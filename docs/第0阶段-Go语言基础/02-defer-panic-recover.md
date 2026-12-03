# 第0阶段知识详解：defer、panic 与 recover

> `defer` 是 Go 最容易被“会用但说不清”的语法。面试常问：参数什么时候求值？多个 `defer` 谁先执行？为什么能改命名返回值？`recover` 为什么有时不生效？本文按“注册 → 执行 → 返回 → 异常”四条线索拆开。

::: info 版本范围
本文以项目使用的 **Go 1.22** 为准。`defer` 的语言语义长期稳定；Go 1.14 起引入 open-coded defer 优化，属于实现细节，不影响语义。Go 1.21 起 `panic(nil)` 会被转换为 `*runtime.PanicNilError`，涉及版本差异时会单独标注。
:::

## 阅读路线

1. 先分清 `defer` 的“注册时机”和“执行时机”。
2. 再理解参数、接收者在注册时求值，以及 LIFO 执行顺序。
3. 最后把 `defer` 与返回值、`panic`、`recover`、`os.Exit` 的关系串起来。

关联内容：

- [第0阶段知识点总览](/第0阶段-Go语言基础/)
- [包与初始化顺序](/第0阶段-Go语言基础/01-包与初始化顺序)
- [Go 函数调用与栈详解](/第一阶段-知识详解/Go函数调用与栈详解)

---

## 一、`defer` 到底做了什么

`defer` 语句做两件事：

1. **注册**一个延迟调用；
2. 在当前函数**即将返回时**，按后进先出（LIFO）顺序执行这些调用。

```go
func f() {
    defer fmt.Println("1")
    defer fmt.Println("2")
    defer fmt.Println("3")
}
```

输出：

```text
3
2
1
```

记住一句话：**`defer` 是函数级的，不是代码块级的。** 它不会在 `if`、`for`、`switch` 块结束时执行，只在所在函数返回时执行。

### 注册时机 vs 执行时机

```go
func f() {
    fmt.Println("A")
    defer fmt.Println("B")
    fmt.Println("C")
}
```

输出是 `A → C → B`。`defer` 语句执行到时只是“登记”，真正的调用发生在函数返回前。

---

## 二、参数在注册时求值

这是最高频的陷阱：

```go
func f() {
    x := 1
    defer fmt.Println("deferred:", x)
    x = 2
    fmt.Println("now:", x)
}
```

输出：

```text
now: 2
deferred: 1
```

原因：`defer fmt.Println("deferred:", x)` 在**注册时**就计算好了参数 `"deferred:"` 和 `1`，并把它们保存起来。后面把 `x` 改成 `2`，不会影响已经保存的实参。

带函数调用的参数同理：

```go
func add(a, b int) int { return a + b }

func f() {
    x := 1
    defer fmt.Println(add(x, 1)) // 注册时就计算 add(1, 1) = 2
    x = 10
}
```

输出 `2`，不是 `11`。

### 方法接收者也在注册时求值

```go
type T struct{ name string }

func (t T) Close() { fmt.Println("close", t.name) }

func f() {
    t := T{name: "a"}
    defer t.Close()
    t.name = "b"
}
```

输出 `close a`。值接收者在注册时被复制，后续修改不影响它。

如果是指针接收者：

```go
func (t *T) ClosePtr() { fmt.Println("close", t.name) }

func f() {
    t := &T{name: "a"}
    defer t.ClosePtr()
    t.name = "b"
}
```

输出 `close b`。指针值本身在注册时复制，但它指向的对象仍可被修改。

### 想延迟读取变量，用闭包

```go
func f() {
    x := 1
    defer func() { fmt.Println("deferred:", x) }()
    x = 2
}
```

输出 `deferred: 2`。因为闭包捕获的是变量 `x`，而不是注册时的值。

::: tip 一句话区分
`defer f(x)` 锁定参数值；`defer func(){ use(x) }()` 在真正执行时读取变量。
:::

---

## 三、`defer` 与返回值

### 1. 无名返回值：先算返回值，再执行 defer

```go
func f() int {
    result := 1
    defer func() { result++ }()
    return result
}
```

返回 `1`。执行 `return result` 时，返回值已经被复制到返回位置；`defer` 修改的是局部变量 `result`，改不到已经复制出去的返回值。

### 2. 命名返回值：defer 可以修改返回槽

```go
func f() (result int) {
    defer func() { result++ }()
    return 1
}
```

返回 `2`。执行顺序是：

1. `return 1` 把 `1` 赋给命名返回值 `result`；
2. 执行 `defer`，`result++` 变成 `2`；
3. 函数真正返回，返回槽里的值是 `2`。

这也是“`defer` 能修改命名返回值”的根本原因：**命名返回值是一个函数级变量，defer 闭包捕获的是它本身。**

### 3. 经典组合：recover 后设置错误

```go
func safeDiv(a, b int) (result int, err error) {
    defer func() {
        if r := recover(); r != nil {
            err = fmt.Errorf("recovered: %v", r)
        }
    }()
    return a / b, nil
}
```

`b == 0` 时除零 panic，`defer` 中的 `recover` 捕获后给 `err` 赋值，函数正常返回，`result` 保持零值。

---

## 四、`panic` 与 `recover`

### 1. panic 展开当前 goroutine 的调用栈

`panic` 发生后，当前 goroutine 会：

1. 停止正常执行；
2. 从当前函数开始，逐层向外执行已经注册的 `defer`；
3. 如果某个 `defer` 中调用了 `recover`，panic 序列停止；
4. 如果没有被 recover，程序打印 panic 信息和栈，然后退出。

```mermaid
flowchart TD
    A["调用 f()"] --> B["f 中 panic"]
    B --> C["执行 f 的 defer<br/>(逆序)"]
    C --> D{"defer 中 recover?"}
    D -- "是" --> E["停止 panic<br/>f 正常返回"]
    D -- "否" --> F["继续执行调用者的 defer"]
    F --> G{"最终被 recover?"}
    G -- "否" --> H["程序崩溃<br/>打印栈"]
    G -- "是" --> E
```

### 2. `recover` 生效的条件

`recover` 只有在**被 defer 的函数直接调用**时才有意义：

```go
func f() {
    defer func() {
        if r := recover(); r != nil {
            fmt.Println("recovered:", r)
        }
    }()
    panic("boom")
}
```

生效。因为 `recover()` 是在被 `defer` 的匿名函数里**直接调用**的。

下面这种不生效：

```go
func helper() any {
    return recover() // 不是被 defer 的函数直接调用
}

func f() {
    defer func() {
        _ = helper() // recover 在 helper 里，拿不到 panic
    }()
    panic("boom")
}
```

`helper` 返回 `nil`，panic 继续向外传播。

### 3. recover 之后发生了什么

`recover` 不会让程序“回到 panic 的那一行继续执行”。它做的是：

- 停止 panic 展开；
- 让发生 panic 的函数**正常返回**（返回值和命名返回值保持当前状态）；
- 控制权回到调用者。

```go
func f() {
    defer func() {
        fmt.Println("recovered:", recover())
    }()
    fmt.Println("before")
    panic("boom")
    fmt.Println("after") // 不会执行
}

func main() {
    f()
    fmt.Println("main continues")
}
```

输出：

```text
before
recovered: boom
main continues
```

### 4. 跨 goroutine 的 panic 无法被其他 goroutine recover

```go
func main() {
    defer func() { recover() }()
    go func() {
        panic("boom") // 这个 panic 属于新 goroutine
    }()
    time.Sleep(time.Second)
}
```

主 goroutine 的 `recover` 救不了子 goroutine 的 panic，程序仍会崩溃。每个 goroutine 都必须自己处理自己的 panic。

### 5. 哪些情况 defer 不会执行

| 情况 | defer 是否执行 |
| --- | --- |
| 函数正常 return | 执行 |
| 函数中 panic | 执行（展开过程中） |
| 调用 `os.Exit` | **不执行** |
| 调用 `runtime.Goexit` | 执行 |
| 程序被信号杀死 | 不保证 |

`os.Exit` 直接终止进程，不会走正常的函数返回路径，所以 `defer` 不会执行。需要落盘、关闭连接时，不要在 `defer` 之后调用 `os.Exit`。

---

## 五、循环里的 `defer` 是重灾区

```go
func process(files []string) error {
    for _, name := range files {
        f, err := os.Open(name)
        if err != nil {
            return err
        }
        defer f.Close() // ❌ 所有文件都要等函数返回才关闭
    }
    return nil
}
```

问题：

- `defer` 注册在当前函数上，不是每次循环结束；
- 文件句柄会一直累积到函数返回；
- 如果文件很多，可能耗尽文件描述符。

正确写法之一是给每次迭代建立独立函数作用域：

```go
func process(files []string) error {
    for _, name := range files {
        if err := processOne(name); err != nil {
            return err
        }
    }
    return nil
}

func processOne(name string) error {
    f, err := os.Open(name)
    if err != nil {
        return err
    }
    defer f.Close()
    // 使用 f
    return nil
}
```

或者显式关闭，并处理 `Close` 的错误。

::: warning defer 与 Close 的错误
`defer f.Close()` 会丢掉 `Close` 返回的错误。对只读文件通常可以接受；对写入型文件（尤其需要 flush 的场景），应使用命名返回值，在 defer 中检查并合并 `Close` 错误。
:::

---

## 六、`defer` 的性能与实现（面试加分）

- Go 1.14 起，编译器对“函数中 defer 数量固定、不在循环里”的常见情况使用 **open-coded defer**：把 defer 记录在栈上，返回时直接调用，开销接近普通函数调用；
- 循环中的 defer、动态数量的 defer 仍可能走堆分配路径，开销更高；
- 因此性能敏感的热循环里，应避免在循环体内直接 `defer`，改用独立函数或显式释放。

面试时不必背汇编，但能说出“open-coded defer 让常见 defer 接近零额外分配”就足够体现深度。

---

## 七、工程最佳实践

1. **资源获取后立刻 defer 释放**：`f, err := os.Open(...)` 之后马上 `defer f.Close()`，不要隔几十行。
2. **加锁后立刻 defer 解锁**：避免中途 return 忘记解锁。
3. **defer 的参数要传“当时的值”**：需要当时值就直接传参，需要最终值就用闭包。
4. **不要在热循环里直接 defer**：用独立函数包一层，或显式关闭。
5. **recover 只放在明确的边界**：goroutine 入口、HTTP 中间件、任务执行器；不要在每个函数里到处 recover。
6. **recover 后要记录日志和堆栈**：只 `recover()` 不记录，等于把问题吞掉。

```go
func worker(task func()) {
    defer func() {
        if r := recover(); r != nil {
            log.Printf("worker panic: %v\n%s", r, debug.Stack())
        }
    }()
    task()
}
```

---

## 八、面试高频问答

### Q1：多个 defer 的执行顺序？

A：后进先出（LIFO）。最后注册的最先执行。

### Q2：defer 的参数什么时候求值？

A：注册时立即求值并保存。函数返回时执行的是当时保存的值，不受后续变量修改影响。

### Q3：defer 能修改返回值吗？

A：能修改**命名返回值**。因为命名返回值是函数级变量，defer 闭包捕获它；无名返回值在 return 时已经复制到返回位置，defer 改局部变量无效。

### Q4：recover 为什么有时不生效？

A：`recover` 必须由被 `defer` 的函数直接调用，且必须发生在同一个 goroutine 的 panic 展开过程中。包在普通函数里、放在另一个 goroutine 里、或者 panic 已经结束后再调用，都拿不到值。

### Q5：defer 在什么情况下不执行？

A：`os.Exit` 直接终止进程时不会执行；被信号杀死等进程级终止也不保证执行。正常 return 和 panic 展开都会执行。

### Q6：循环里写 defer 有什么问题？

A：defer 注册在函数上，循环不会触发执行，资源会累积到函数返回；大量循环可能耗尽文件描述符或内存。应把循环体抽成独立函数，或显式释放。

### Q7：panic 和 error 怎么选？

A：`error` 表示预期内的失败，由调用者决定如何处理；`panic` 表示程序无法继续的错误（如不可恢复的编程错误、初始化失败）。业务错误不要用 panic 控制流程。

---

## 九、自测清单

- [ ] 能写出一段代码，验证 defer 的 LIFO 顺序
- [ ] 能解释 `defer fmt.Println(x)` 与 `defer func(){ fmt.Println(x) }()` 的区别
- [ ] 能写出用 defer 修改命名返回值的例子，并说明原因
- [ ] 能说出 recover 生效的三个条件
- [ ] 能解释 panic 在子 goroutine 中为什么主 goroutine 救不了
- [ ] 能说明 `os.Exit` 与 `runtime.Goexit` 对 defer 的不同影响
- [ ] 能指出循环里 defer 的问题并给出两种修复方式
- [ ] 能在 goroutine 入口写出带日志的 recover 边界

> 下一步：[变量、常量与零值](/第0阶段-Go语言基础/03-变量常量与零值) —— 回到数据本身，理解声明、类型与 nil。
