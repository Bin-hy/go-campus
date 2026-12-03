# 第0阶段知识详解：流程控制与 range 陷阱

> `for range` 看起来最简单，却藏着副本、求值时机、遍历顺序、循环变量复用等一堆坑。本文把 `if`、`for`、`switch`、`select`、`range` 的真实语义一次讲清。

::: info 版本范围
本文以项目使用的 **Go 1.22** 为准。Go 1.22 有两个重要变化：循环变量改为每轮新建；支持对整数做 `range`（如 `for i := range 5`）。Go 1.23 起还支持 range-over-func，本文不展开。
:::

## 阅读路线

1. 先理解 `if`、`for`、`switch` 的作用域与跳出规则。
2. 再重点掌握 `range` 对数组、切片、map、string、channel 的不同语义。
3. 最后记住循环中修改集合、`break`/`continue` 标签、`select` 的常见坑。

关联内容：

- [第0阶段知识点总览](/第0阶段-Go语言基础/)
- [函数、方法与接口满足](/第0阶段-Go语言基础/04-函数与方法)
- [Slice、Map 与内存布局](/第一阶段-知识详解/Slice-Map与内存布局)

---

## 一、`if` 与作用域

`if` 可以带一个初始化语句：

```go
if data, err := read(); err == nil {
    fmt.Println(len(data))
} else {
    fmt.Println("read failed:", err)
}
```

`data` 和 `err` 的作用域是整个 `if/else` 语句，包括 `else` 分支，但不包括语句之后。这是 Go 控制“错误变量局部化”的常用写法。

```go
if v, ok := m[key]; ok {
    fmt.Println(v)
}
// 这里 v、ok 已不可见
```

---

## 二、`for` 的四种形态

```go
for i := 0; i < 10; i++ { } // 三段式
for i < 10 { }              // 只有条件
for { }                     // 无限循环
for i, v := range xs { }    // range
```

`for` 的条件每轮都会重新求值：

```go
for i := 0; i < len(s); i++ {
    // 每轮都会调用 len(s)
}
```

对 slice/map/string 来说 `len` 是 O(1)，影响不大；但如果条件里有函数调用或复杂表达式，应该提前算好。

### Go 1.22：整数 range

```go
for i := range 3 {
    fmt.Println(i) // 0 1 2
}
```

等价于 `for i := 0; i < 3; i++`，但更简洁。`for range 3` 也可以只循环次数、不使用变量。

---

## 三、`range` 的真实语义

### 1. `range` 表达式只求值一次

```go
s := []int{1, 2, 3}
for i, v := range s {
    if i == 0 {
        s = append(s, 4)
    }
    fmt.Println(i, v)
}
```

`range s` 在循环开始时求值一次，得到当时的 slice header（指针、len、cap）。循环次数按当时的 `len` 决定，所以追加的 `4` 不会被遍历到。

### 2. 数组：遍历的是副本

```go
a := [3]int{1, 2, 3}
for i, v := range a {
    if i == 0 {
        a[1] = 100
    }
    fmt.Println(v)
}
```

输出 `1 2 3`。`range` 对数组求值时复制了整个数组，循环内修改 `a` 不影响遍历副本。

对切片则不同：

```go
s := []int{1, 2, 3}
for i, v := range s {
    if i == 0 {
        s[1] = 100
    }
    fmt.Println(v)
}
```

输出 `1 100 3`。切片 header 被复制，但底层数组共享，修改元素能被看到。

如果不想复制大数组，可以用 `&a` 遍历：

```go
for i, v := range &a { } // 遍历指针指向的数组，不复制
```

### 3. 元素变量 `v` 是副本

```go
s := []int{1, 2, 3}
for _, v := range s {
    v *= 10 // 只改副本，不影响 s
}
fmt.Println(s) // [1 2 3]
```

要修改元素，用索引：

```go
for i := range s {
    s[i] *= 10
}
```

### 4. 不要取 `v` 的地址

```go
var ptrs []*int
for _, v := range s {
    ptrs = append(ptrs, &v) // ❌ 取的是循环变量的地址
}
```

旧版本所有指针都指向同一个 `v`；Go 1.22 起每轮新建 `v`，指针不再全部相同，但仍然不是“元素地址”。要元素地址就用 `&s[i]`。

### 5. map：顺序随机，增删有规则

```go
m := map[string]int{"a": 1, "b": 2, "c": 3}
for k, v := range m {
    fmt.Println(k, v)
}
```

规则：

- 遍历顺序**没有任何保证**，每次运行、每次遍历都可能不同；
- 遍历中删除尚未访问的 key，该 key 不会出现；
- 遍历中新增 key，可能被访问，也可能被跳过；
- nil map 的 range 循环 0 次，不 panic。

```go
for k := range m {
    delete(m, k) // 安全：边遍历边删除
}
```

### 6. map 元素不可寻址

```go
type User struct{ Name string }

m := map[int]User{1: {Name: "tom"}}
// m[1].Name = "jerry" // 编译错误：cannot assign to struct field
// _ = &m[1]           // 编译错误：cannot take address

u := m[1]
u.Name = "jerry"
m[1] = u // 取出、修改、写回
```

### 7. string：按 rune 遍历，索引是字节偏移

```go
s := "你好"
for i, r := range s {
    fmt.Printf("index=%d rune=%c\n", i, r)
}
```

输出：

```text
index=0 rune=你
index=3 rune=好
```

- `i` 是当前 rune 的起始**字节**下标，不是字符序号；
- 遇到非法 UTF-8 字节，会得到 `utf8.RuneError`，并按规则前进；
- 想按字节遍历用 `for i := 0; i < len(s); i++`。

### 8. channel：一直收到关闭

```go
for v := range ch {
    fmt.Println(v)
}
```

等价于不断接收，直到 channel 关闭并排空。nil channel 的 range 会永久阻塞。

### 9. Go 1.22 循环变量：每轮新建

```go
funcs := make([]func(), 0, 3)
for i := 0; i < 3; i++ {
    funcs = append(funcs, func() { fmt.Println(i) })
}
for _, f := range funcs {
    f()
}
```

Go 1.22+ 输出 `0 1 2`；旧版本输出 `3 3 3`。`range` 声明的 `k, v` 同样每轮新建。

注意：在循环外声明的变量仍然是共享的：

```go
var i int
for i = 0; i < 3; i++ {
    funcs = append(funcs, func() { fmt.Println(i) })
}
// 仍然共享 i
```

---

## 四、`switch` 的规则

### 1. 默认不贯穿

```go
switch x {
case 1:
    fmt.Println("one")
case 2:
    fmt.Println("two")
}
```

每个 case 执行完自动结束，不需要 `break`。需要贯穿时显式写 `fallthrough`：

```go
switch x {
case 1:
    fmt.Println("one")
    fallthrough
case 2:
    fmt.Println("two") // x==1 时也会执行
}
```

`fallthrough` 只能出现在 case 末尾，且必须紧邻下一个 case，不看下一个 case 的条件。

### 2. 无表达式的 switch

```go
switch {
case score >= 90:
    fmt.Println("A")
case score >= 60:
    fmt.Println("B")
default:
    fmt.Println("C")
}
```

等价于 `switch true`，适合替代长 `if-else`。

### 3. `break` 跳出的是 switch

```go
for i := 0; i < 10; i++ {
    switch {
    case i == 5:
        break // 只跳出 switch，循环继续
    }
}
```

想跳出外层循环，用标签：

```go
loop:
for i := 0; i < 10; i++ {
    switch {
    case i == 5:
        break loop
    }
}
```

### 4. 类型 switch

```go
switch v := x.(type) {
case int:
    fmt.Println("int", v)
case string:
    fmt.Println("string", v)
default:
    fmt.Println("other")
}
```

类型 switch 里不能使用 `fallthrough`。

---

## 五、`select` 的规则

`select` 用于同时等待多个 channel 操作：

```go
select {
case v := <-ch1:
    fmt.Println("ch1", v)
case ch2 <- 42:
    fmt.Println("sent to ch2")
case <-ctx.Done():
    return ctx.Err()
default:
    fmt.Println("no channel ready")
}
```

要点：

- 多个 case 同时就绪时，随机选择一个，保证公平；
- 有 `default` 时不会阻塞，没有就绪 case 就执行 default；
- `select {}` 永久阻塞；
- nil channel 的 case 永远不就绪，可用于动态禁用分支；
- `break` 只跳出 `select`，要跳出外层 `for` 用标签。

```go
loop:
for {
    select {
    case <-ctx.Done():
        break loop
    case v := <-ch:
        _ = v
    }
}
```

---

## 六、`goto` 与标签

`goto` 可以跳到同函数内的标签，但有限制：

- 不能跳过变量声明进入其作用域；
- 不能跳入其他代码块；
- 标签是函数级作用域。

```go
func f() {
    i := 0
loop:
    if i < 3 {
        i++
        goto loop
    }
}
```

工程中 `goto` 多用于统一错误清理，但大多数场景用 `defer` 和函数拆分更清晰。

---

## 七、常见陷阱清单

| 写法 | 问题 | 正确做法 |
| --- | --- | --- |
| `for _, v := range s { v.x = 1 }` | 改的是副本 | `for i := range s { s[i].x = 1 }` |
| `for _, v := range s { ptrs = append(ptrs, &v) }` | 取循环变量地址 | `&s[i]` |
| `for k := range m { delete(m, k) }` | 可以，安全 | 无需修改 |
| `for k, v := range m { m[k+"x"] = v }` | 新增可能被遍历到 | 先收集再写，或接受不确定 |
| `for i := range arr { arr[i] = ... }` | 正确 | 数组按索引写回 |
| `break` 在 `switch`/`select` 里 | 只跳出当前结构 | 用标签跳出外层循环 |
| 循环里 `defer` | 累积到函数返回 | 抽成独立函数 |
| `len(s)` 在 for 条件里 | 每轮求值 | 提前算好 |

---

## 八、面试高频问答

### Q1：`range` 遍历切片时修改切片会怎样？

A：`range` 表达式开始时求值一次，循环次数按当时的长度决定。修改已有元素可见；`append` 新增的元素不会被本轮遍历到。

### Q2：`range` 数组和切片有什么区别？

A：数组是值类型，`range` 会复制整个数组，循环内修改原数组不影响遍历；切片只复制 header，底层数组共享，修改元素可见。

### Q3：`range` 的 value 是引用吗？

A：不是。value 是元素的副本。修改 value 不影响原集合，需要修改就用索引。

### Q4：map 遍历为什么无序？

A：语言规范不保证顺序，运行时会随机化起始位置，避免程序依赖遍历顺序。工程上需要有序就先把 key 取出来排序。

### Q5：循环里 `break` 能跳出 switch 外层循环吗？

A：不能。`break` 只跳出最内层的 `for`、`switch` 或 `select`。要跳出外层循环，给循环加标签并使用 `break label`。

### Q6：Go 1.22 循环变量有什么变化？

A：由 `for` 初始化语句 `:=` 声明的变量、`range` 声明的变量，改为每轮迭代新建。闭包捕获的是当轮变量，不再全部共享同一个变量；循环外声明的变量仍共享。

### Q7：`select` 多个 case 同时就绪会选哪个？

A：随机选一个，保证公平。没有就绪 case 且有 `default` 时执行 default，否则阻塞。

---

## 九、自测清单

- [ ] 能解释 `range` 数组与切片的复制差异
- [ ] 能说明 `range` 的 value 是副本，并写出正确的元素修改方式
- [ ] 能说出 map 遍历无序、边遍历边删除/新增的规则
- [ ] 能解释 string 的 `range` 索引为什么是字节偏移
- [ ] 能写出用标签跳出多层循环的代码
- [ ] 能说明 `fallthrough` 的规则与限制
- [ ] 能解释 `break` 在 `switch`、`select`、`for` 中的不同作用
- [ ] 能说明 Go 1.22 循环变量新语义及旧代码的兼容写法

> 下一步：[错误处理与基础工程约定](/第0阶段-Go语言基础/06-错误处理与基础工程) —— 把失败表达清楚。
