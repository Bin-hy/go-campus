import { defineConfig } from 'vitepress'
import { withMermaid } from 'vitepress-plugin-mermaid'
import { buildExerciseSidebar } from './exercises'

export default withMermaid(defineConfig({
  lang: 'zh-CN',
  title: 'GoCampus',
  description: '面向 AI 应用开发实习的 Go 学习与实战手册',
  cleanUrls: true,
  lastUpdated: true,

  // 数学公式：VitePress 的 math 支持基于 markdown-it-mathjax3，在**构建期**把 TeX
  // 渲染成 SVG 写进 HTML（客户端零 JS / 零字体依赖，暗色模式也不会闪）。
  // 行内 `$...$` 与块级 `$$...$$` 均可；代码块、行内代码里的 $ 不受影响。
  markdown: {
    math: true,
  },

  mermaid: {
    theme: 'base',
    themeVariables: {
      primaryColor: '#e6fcf5',
      primaryBorderColor: '#087f5b',
      primaryTextColor: '#212529',
      secondaryColor: '#f1f3f5',
      secondaryBorderColor: '#099268',
      tertiaryColor: '#fff9db',
      tertiaryBorderColor: '#f59f00',
      lineColor: '#099268',
      textColor: '#343a40',
      fontSize: '14px',
      fontFamily: 'system-ui, -apple-system, sans-serif',
      nodeTextColor: '#212529',
    },
    // 关闭「自动缩放到容器宽度」：mermaid 默认 useMaxWidth: true 会把整张 SVG（含文字）
    // 等比压进正文列宽，节点一多文字就小到看不清。
    // 这里保留原始尺寸 → 超宽时在 .mermaid 内横向滚动，看不全再点「放大查看」（见 theme/mermaid-zoom.ts）。
    flowchart: { useMaxWidth: false },
    sequence: { useMaxWidth: false },
    class: { useMaxWidth: false },
    state: { useMaxWidth: false },
    er: { useMaxWidth: false },
    gantt: { useMaxWidth: false },
    journey: { useMaxWidth: false },
    pie: { useMaxWidth: false },
    quadrantChart: { useMaxWidth: false },
    xyChart: { useMaxWidth: false },
    mindmap: { useMaxWidth: false },
    timeline: { useMaxWidth: false },
    gitGraph: { useMaxWidth: false },
    block: { useMaxWidth: false },
    packet: { useMaxWidth: false },
    architecture: { useMaxWidth: false },
    c4: { useMaxWidth: false },
    requirement: { useMaxWidth: false },
    kanban: { useMaxWidth: false },
  },
  mermaidPlugin: {
    class: 'mermaid',
  },

  // mermaid 11.17 的 ESM chunk 直接 `import ... from "fastdom"` 和
  // `fastdom/extensions/fastdom-promised.js`，这两个文件都是 CJS；
  // pnpm 下它们没有被提升到根 node_modules，Vite 开发期的依赖扫描不会预构建，
  // 浏览器就会收到原始 CJS 文件并报 "does not provide an export named 'default'"。
  // 用「父包 > 子包」的写法强制预构建，交给 esbuild 做 CJS→ESM 互操作。
  vite: {
    optimizeDeps: {
      include: [
        'mermaid > fastdom',
        'mermaid > fastdom/extensions/fastdom-promised.js',
      ],
    },
  },

  head: [
    ['meta', { name: 'theme-color', content: '#087f5b' }],
    ['link', { rel: 'icon', type: 'image/svg+xml', href: '/logo.svg' }]
  ],

  themeConfig: {
    logo: '/logo.svg',
    siteTitle: 'GoCampus',

    nav: [
      { text: '首页', link: '/' },
      {
        text: '学习路线',
        items: [
          { text: '总体规划', link: '/学习计划安排/总体规划' },
          { text: '第0阶段 · Go 语言基础', link: '/学习计划安排/第0阶段-Go语言基础' },
          { text: '第一阶段 · Go 语言深入', link: '/学习计划安排/第一阶段-Go语言深入' },
          { text: '第二阶段 · 计算机基础', link: '/学习计划安排/第二阶段-计算机基础强化' },
          { text: '第三阶段 · AI 应用开发', link: '/学习计划安排/第三阶段-AI应用开发基础' },
          { text: '30 天冲刺训练营', link: '/路线专题/' },
          { text: '导师学习路径（RAG / Agent）', link: '/导师学习路径/' }
        ]
      },
      {
        text: '转岗大模型算法',
        items: [
          { text: '总览 · 作战地图', link: '/转岗大模型算法/' },
          { text: '01 · 岗位分层与差距诊断', link: '/转岗大模型算法/01-目标岗位分层与差距诊断' },
          { text: '02 · 数学地基最小集', link: '/转岗大模型算法/02-数学地基最小集' },
          { text: '03 · PyTorch 与训练工程地基', link: '/转岗大模型算法/03-PyTorch与训练工程地基' },
          { text: '04 · Transformer 与 LLM 原理手推', link: '/转岗大模型算法/04-Transformer与LLM原理手推' },
          { text: '05 · 多模态原理与架构谱系', link: '/转岗大模型算法/05-多模态原理与架构谱系' },
          { text: '06 · 核心项目：多模态小模型从零训练', link: '/转岗大模型算法/06-核心项目-多模态小模型从零训练' },
          { text: '07 · 训练与推理工程进阶', link: '/转岗大模型算法/07-训练与推理工程进阶' },
          { text: '08 · 评测体系与技术报告', link: '/转岗大模型算法/08-评测体系与技术报告' },
          { text: '09 · 京东实习期的算法筹码经营', link: '/转岗大模型算法/09-京东实习期的算法筹码经营' },
          { text: '10 · 大模型算法日常实习投递与面试', link: '/转岗大模型算法/10-大模型算法日常实习投递与面试' },
          { text: '11 · 2028 届秋招规划与简历转化', link: '/转岗大模型算法/11-2028届秋招规划与简历转化' },
          { text: '12 · 资源、算力与弹性周计划', link: '/转岗大模型算法/12-资源算力与弹性周计划' }
        ]
      },
      {
        text: 'AI 后训练',
        items: [
          { text: '专栏总览 · 学习路线（先读）', link: '/AI后训练专栏/' },
          { text: '01 · 大模型的一生', link: '/AI后训练专栏/01-大模型的一生' },
          { text: '02 · 读懂训练的最小知识', link: '/AI后训练专栏/02-读懂训练的最小知识' },
          { text: '03 · SFT 指令微调', link: '/AI后训练专栏/03-SFT指令微调' },
          { text: '04 · LoRA 与 QLoRA', link: '/AI后训练专栏/04-LoRA与QLoRA' },
          { text: '05 · 数据工程', link: '/AI后训练专栏/05-数据工程' },
          { text: '06 · 偏好对齐', link: '/AI后训练专栏/06-偏好对齐' },
          { text: '07 · 训练工程', link: '/AI后训练专栏/07-训练工程' },
          { text: '08 · 评测体系', link: '/AI后训练专栏/08-评测体系' },
          { text: '09 · 推理部署与成本', link: '/AI后训练专栏/09-推理部署与成本' },
          { text: '10 · 企业级决策', link: '/AI后训练专栏/10-企业级决策' },
          { text: '11 · 岗位地图与面试', link: '/AI后训练专栏/11-岗位地图与面试' },
          { text: '12 · 实战项目', link: '/AI后训练专栏/12-实战项目' },
          { text: '—— 进阶篇 ——', link: '/AI后训练专栏/13-注意力与反向传播手推' },
          { text: '13 · 注意力与反向传播手推', link: '/AI后训练专栏/13-注意力与反向传播手推' },
          { text: '14 · LoRA 的数学', link: '/AI后训练专栏/14-LoRA的数学' },
          { text: '15 · 从 RLHF 推导 DPO', link: '/AI后训练专栏/15-从RLHF推导DPO' },
          { text: '16 · PPO 与 GRPO', link: '/AI后训练专栏/16-PPO与GRPO' },
          { text: '17 · Scaling Law 与预算', link: '/AI后训练专栏/17-ScalingLaw与预算' },
          { text: '18 · Roofline 与量化', link: '/AI后训练专栏/18-Roofline与量化' },
          { text: '19 · 面试实战', link: '/AI后训练专栏/19-面试实战' }
        ]
      },
      {
        text: '多模态专栏',
        items: [
          { text: '专栏总览 · 知识地图', link: '/多模态学习专栏/' },
          { text: '00 · 知识点总表（进度追踪）', link: '/多模态学习专栏/00-知识点总表' },
          { text: '01 · 视频多模态', link: '/多模态学习专栏/01-视频多模态-知识点大纲' },
          { text: '02 · 生图模型', link: '/多模态学习专栏/02-生图模型-知识点大纲' },
          { text: '02 · 生图模型 · 事实与面试弹药', link: '/多模态学习专栏/02-生图模型-事实与面试弹药' },
          { text: '03 · 图片理解 VL 模型', link: '/多模态学习专栏/03-图片理解VL模型-知识点大纲' },
          { text: '03 · 图片理解 VL · 事实与面试弹药', link: '/多模态学习专栏/03-图片理解VL模型-事实与面试弹药' },
          { text: '学习日志', link: '/多模态学习专栏/学习日志' }
        ]
      },
      {
        text: '知识详解',
        items: [
          { text: 'Go 语言基础（第0阶段）', link: '/第0阶段-Go语言基础/' },
          { text: 'Go 语言底层原理（10 篇）', link: '/第一阶段-知识详解/' },
          { text: '第二阶段 · 操作系统', link: '/第二阶段-知识详解/操作系统面试详解' },
          { text: '第二阶段 · 计算机网络', link: '/第二阶段-知识详解/计算机网络面试详解' },
          { text: '第二阶段 · 分布式系统', link: '/第二阶段-知识详解/分布式系统面试详解' },
          { text: '后端技术栈强化（S1-S12）', link: '/后端技术栈强化/' },
          { text: 'S10 · 向量数据库 Milvus', link: '/后端技术栈强化/10-milvus/01-向量检索原理' },
          { text: 'S11 · Elasticsearch', link: '/后端技术栈强化/11-elasticsearch/01-为什么需要搜索引擎' },
          { text: 'S12 · 消息队列专题（Kafka vs RabbitMQ）', link: '/后端技术栈强化/12-mq/' }
        ]
      },
      {
        text: '架构与工程',
        items: [
          { text: '架构师修炼 · 总览', link: '/架构师修炼/' },
          { text: '19 · pprof 性能调优实战', link: '/架构师修炼/19-pprof实战/' },
          { text: 'Go 微服务实战教程', link: '/microservice-code教程/' },
          { text: 'K8s Code 编程教程', link: '/k8s-code教程/' }
        ]
      },
      {
        text: '项目与面试',
        items: [
          { text: '项目实战（MewCode / RAG / Harness）', link: '/项目实战/' },
          { text: '主流 Agent 拆解（pi / Eino / LangGraph）', link: '/主流agent拆解/' },
          { text: '面试项目深挖（四项目深挖包）', link: '/面试项目深挖/' },
          { text: '代码练习指南', link: '/练习指南' },
          { text: '习题集和答案', link: '/习题集和答案/' }
        ]
      }
    ],
    sidebar: {
      '/AI后训练专栏/': [
        {
          text: '总览',
          items: [
            { text: '专栏总览 · 八周路线（先读）', link: '/AI后训练专栏/' }
          ]
        },
        {
          text: 'A · 建立全局图景',
          collapsed: false,
          items: [
            { text: '01 · 大模型的一生', link: '/AI后训练专栏/01-大模型的一生' },
            { text: '02 · 读懂训练的最小知识', link: '/AI后训练专栏/02-读懂训练的最小知识' }
          ]
        },
        {
          text: 'B · 核心方法',
          collapsed: false,
          items: [
            { text: '03 · SFT 指令微调', link: '/AI后训练专栏/03-SFT指令微调' },
            { text: '04 · LoRA 与 QLoRA', link: '/AI后训练专栏/04-LoRA与QLoRA' },
            { text: '05 · 数据工程', link: '/AI后训练专栏/05-数据工程' },
            { text: '06 · 偏好对齐', link: '/AI后训练专栏/06-偏好对齐' }
          ]
        },
        {
          text: 'C · 工程与落地',
          items: [
            { text: '07 · 训练工程', link: '/AI后训练专栏/07-训练工程' },
            { text: '08 · 评测体系', link: '/AI后训练专栏/08-评测体系' },
            { text: '09 · 推理部署与成本', link: '/AI后训练专栏/09-推理部署与成本' },
            { text: '10 · 企业级决策', link: '/AI后训练专栏/10-企业级决策' }
          ]
        },
        {
          text: 'D · 求职收口',
          items: [
            { text: '11 · 岗位地图与面试', link: '/AI后训练专栏/11-岗位地图与面试' },
            { text: '12 · 实战项目', link: '/AI后训练专栏/12-实战项目' }
          ]
        },
        {
          text: 'E · 进阶篇（公式 + 交互）',
          collapsed: false,
          items: [
            { text: '13 · 注意力与反向传播手推', link: '/AI后训练专栏/13-注意力与反向传播手推' },
            { text: '14 · LoRA 的数学', link: '/AI后训练专栏/14-LoRA的数学' },
            { text: '15 · 从 RLHF 推导 DPO', link: '/AI后训练专栏/15-从RLHF推导DPO' },
            { text: '16 · PPO 与 GRPO', link: '/AI后训练专栏/16-PPO与GRPO' },
            { text: '17 · Scaling Law 与预算', link: '/AI后训练专栏/17-ScalingLaw与预算' },
            { text: '18 · Roofline 与量化', link: '/AI后训练专栏/18-Roofline与量化' },
            { text: '19 · 面试实战', link: '/AI后训练专栏/19-面试实战' }
          ]
        },
        {
          text: '相关链接',
          items: [
            { text: '转岗大模型算法 · Transformer 原理', link: '/转岗大模型算法/04-Transformer与LLM原理手推' },
            { text: '转岗大模型算法 · PyTorch 训练地基', link: '/转岗大模型算法/03-PyTorch与训练工程地基' }
          ]
        }
      ],
      '/多模态学习专栏/': [
        {
          text: '总览',
          items: [
            { text: '专栏总览 · 知识地图（先读）', link: '/多模态学习专栏/' },
            { text: '00 · 知识点总表（进度追踪）', link: '/多模态学习专栏/00-知识点总表' }
          ]
        },
        {
          text: 'A · 三大模块知识点大纲',
          collapsed: false,
          items: [
            { text: '03 · 图片理解 VL 模型（建议先学）', link: '/多模态学习专栏/03-图片理解VL模型-知识点大纲' },
            { text: '02 · 生图模型', link: '/多模态学习专栏/02-生图模型-知识点大纲' },
            { text: '01 · 视频多模态', link: '/多模态学习专栏/01-视频多模态-知识点大纲' }
          ]
        },
        {
          text: 'B · 事实底稿（查数字与模型对照）',
          items: [
            { text: '02 · 生图模型 · 事实与面试弹药', link: '/多模态学习专栏/02-生图模型-事实与面试弹药' },
            { text: '03 · 图片理解 VL · 事实与面试弹药', link: '/多模态学习专栏/03-图片理解VL模型-事实与面试弹药' }
          ]
        },
        {
          text: 'C · 记录与迭代',
          items: [
            { text: '学习日志', link: '/多模态学习专栏/学习日志' }
          ]
        },
        {
          text: '相关链接',
          items: [
            { text: '转岗大模型算法 · 多模态架构谱系', link: '/转岗大模型算法/05-多模态原理与架构谱系' },
            { text: '导师学习路径 · 生成原理零基础方案', link: '/导师学习路径/11-JD专题-生成原理零基础学习方案' },
            { text: '导师学习路径 · 文生视频与 Diffusion', link: '/导师学习路径/07-JD专题-文生视频与Diffusion模型' }
          ]
        }
      ],
      '/面试项目深挖/': [
        {
          text: '栏目总览',
          items: [
            { text: '选材建议与阅读路线（先读）', link: '/面试项目深挖/' }
          ]
        },
        {
          text: 'Vistack 视频平台 · 字节面试专项',
          items: [
            { text: '项目入口与事实底盘（先读）', link: '/面试项目深挖/Vistack/' },
            { text: '01 · 项目全景与三版口述稿', link: '/面试项目深挖/Vistack/01-项目全景与三版口述稿' },
            { text: '02 · 上传链路与对象存储', link: '/面试项目深挖/Vistack/02-上传链路与对象存储' },
            { text: '03 · DASH 转码与 ABR 自适应码率', link: '/面试项目深挖/Vistack/03-DASH转码与ABR自适应码率' },
            { text: '04 · gRPC 远程转码与 etcd 服务发现', link: '/面试项目深挖/Vistack/04-gRPC远程转码与etcd服务发现' },
            { text: '05 · Kafka 异步编排与任务可靠性', link: '/面试项目深挖/Vistack/05-Kafka异步编排与任务可靠性' },
            { text: '06 · 缓存限流与高并发计数', link: '/面试项目深挖/Vistack/06-缓存限流与高并发计数' },
            { text: '07 · 鉴权与安全防线', link: '/面试项目深挖/Vistack/07-鉴权与安全防线' },
            { text: '08 · 面试官追问链实战', link: '/面试项目深挖/Vistack/08-面试官追问链实战' },
            { text: '09 · 风险点与诚实话术（必读）', link: '/面试项目深挖/Vistack/09-风险点与诚实话术' },
            { text: '10 · 速答题库与背诵卡', link: '/面试项目深挖/Vistack/10-速答题库与背诵卡' },
            { text: '11 · 代码地图与事实索引', link: '/面试项目深挖/Vistack/11-代码地图与事实索引' }
          ]
        },
        {
          text: 'BinRag 文档知识库问答 · 字节面试专项',
          items: [
            { text: '项目入口与阅读路线（先读）', link: '/面试项目深挖/BinRag/' },
            { text: '00 · 使用说明与阅读路线', link: '/面试项目深挖/BinRag/00-使用说明与阅读路线' },
            { text: '01 · 项目口述介绍', link: '/面试项目深挖/BinRag/01-项目口述介绍' },
            { text: '02 · 入库链路深挖问答', link: '/面试项目深挖/BinRag/02-入库链路深挖问答' },
            { text: '03 · 检索与重排深挖问答（主战场）', link: '/面试项目深挖/BinRag/03-检索与重排深挖问答' },
            { text: '04 · LLM 问答链路深挖问答', link: '/面试项目深挖/BinRag/04-LLM问答链路深挖问答' },
            { text: '05 · MCP Server 深挖问答', link: '/面试项目深挖/BinRag/05-MCP-Server深挖问答' },
            { text: '06 · 认证权限与多租户深挖问答', link: '/面试项目深挖/BinRag/06-认证权限与多租户深挖问答' },
            { text: '07 · 工程化部署与评估深挖问答', link: '/面试项目深挖/BinRag/07-工程化部署与评估深挖问答' },
            { text: '08 · 压力面：量化指标与反问', link: '/面试项目深挖/BinRag/08-压力面-量化指标与反问' },
            { text: '09 · 口袋速背卡片', link: '/面试项目深挖/BinRag/09-口袋速背卡片' }
          ]
        },
        {
          text: 'BinRag · 源码档案（逐行核对用）',
          collapsed: true,
          items: [
            { text: '01 · 检索与向量存储', link: '/面试项目深挖/BinRag/_源码档案（逐行核对用）/01-retrieval' },
            { text: '02 · 文档入库链路', link: '/面试项目深挖/BinRag/_源码档案（逐行核对用）/02-ingest' },
            { text: '03 · RAG 问答编排', link: '/面试项目深挖/BinRag/_源码档案（逐行核对用）/03-rag-engine' },
            { text: '04 · API / 认证 / 存储', link: '/面试项目深挖/BinRag/_源码档案（逐行核对用）/04-api-auth-store' },
            { text: '05 · MCP Server', link: '/面试项目深挖/BinRag/_源码档案（逐行核对用）/05-mcp' },
            { text: '06 · 工程化 / 部署 / 评估', link: '/面试项目深挖/BinRag/_源码档案（逐行核对用）/06-engineering' }
          ]
        },
        {
          text: 'EasyCoding 终端 AI Agent · 字节面试专项',
          items: [
            { text: '项目入口与事实校正（先读）', link: '/面试项目深挖/EasyCoding/' },
            { text: '00 · 导读与简历事实校正', link: '/面试项目深挖/EasyCoding/00-导读-项目速览与事实校正' },
            { text: '01 · 项目口述稿（多版本）', link: '/面试项目深挖/EasyCoding/01-项目口述稿-多版本' },
            { text: '02 · 简历五大技术点拆解', link: '/面试项目深挖/EasyCoding/02-简历五大技术点拆解' },
            { text: '03 · 题库：协议与 Agent 循环', link: '/面试项目深挖/EasyCoding/03-面试题库-协议与Agent循环' },
            { text: '04 · 题库：权限与安全（重点）', link: '/面试项目深挖/EasyCoding/04-面试题库-权限与安全' },
            { text: '05 · 题库：MCP 与会话压缩', link: '/面试项目深挖/EasyCoding/05-面试题库-MCP与会话压缩' },
            { text: '06 · 压力面与陷阱题（必读）', link: '/面试项目深挖/EasyCoding/06-压力面-陷阱题与简历修正' },
            { text: '07 · 白板手写题与反问', link: '/面试项目深挖/EasyCoding/07-白板手写题与反问收尾' },
            { text: '08 · 口袋速背卡片', link: '/面试项目深挖/EasyCoding/08-口袋速背卡片' }
          ]
        },
        {
          text: 'ShatangAI 电商 AI 视频生成平台 · 字节面试专项',
          items: [
            { text: '项目入口与诚实边界（先读）', link: '/面试项目深挖/ShatangAI/' },
            { text: '00 · 使用说明与事实校正（先读）', link: '/面试项目深挖/ShatangAI/00-使用说明与事实校正' },
            { text: '01 · 项目口述介绍（多版本）', link: '/面试项目深挖/ShatangAI/01-项目口述介绍-多版本' },
            { text: '02 · 架构全景与一次生成的完整时序', link: '/面试项目深挖/ShatangAI/02-架构全景与一次生成的完整时序' },
            { text: '03 · 简历四条主线拆解', link: '/面试项目深挖/ShatangAI/03-简历四条主线拆解' },
            { text: '04 · 题库：任务队列与状态机（主战场）', link: '/面试项目深挖/ShatangAI/04-任务队列与状态机深挖问答' },
            { text: '05 · 题库：多供应商与多段一致性', link: '/面试项目深挖/ShatangAI/05-多供应商与多段一致性深挖问答' },
            { text: '06 · 题库：积分计费与支付', link: '/面试项目深挖/ShatangAI/06-积分计费与支付深挖问答' },
            { text: '07 · 题库：前端与管理后台', link: '/面试项目深挖/ShatangAI/07-前端架构与管理后台深挖问答' },
            { text: '08 · 题库：基础设施与部署', link: '/面试项目深挖/ShatangAI/08-基础设施与部署深挖问答' },
            { text: '09 · 生产事故与踩坑故事集（弹药库）', link: '/面试项目深挖/ShatangAI/09-生产事故与踩坑故事集' },
            { text: '10 · 压力面与简历修正话术（必读）', link: '/面试项目深挖/ShatangAI/10-压力面与简历修正话术' },
            { text: '11 · 白板手写题与设计题', link: '/面试项目深挖/ShatangAI/11-白板手写题与设计题' },
            { text: '12 · 速背卡片（考前只看这个）', link: '/面试项目深挖/ShatangAI/12-速背卡片' },
            { text: '13 · 代码地图与事实索引', link: '/面试项目深挖/ShatangAI/13-代码地图与事实索引' },
            { text: '14 · 题库：Agent 对话与 Skill 体系', link: '/面试项目深挖/ShatangAI/14-Agent对话与Skill体系深挖问答' },
            { text: '15 · 题库：长视频分段生成与一致性', link: '/面试项目深挖/ShatangAI/15-长视频分段生成与一致性深挖问答' }
          ]
        }
      ],
      '/转岗大模型算法/': [
        {
          text: '总览',
          items: [
            { text: '从 Agent 后端到算法岗的作战地图（先读）', link: '/转岗大模型算法/' },
            { text: '01 · 目标岗位分层与差距诊断', link: '/转岗大模型算法/01-目标岗位分层与差距诊断' }
          ]
        },
        {
          text: 'A · 原理地基（P0 预热与双线期）',
          collapsed: false,
          items: [
            { text: '02 · 数学地基最小集', link: '/转岗大模型算法/02-数学地基最小集' },
            { text: '03 · PyTorch 与训练工程地基', link: '/转岗大模型算法/03-PyTorch与训练工程地基' },
            { text: '04 · Transformer 与 LLM 原理手推', link: '/转岗大模型算法/04-Transformer与LLM原理手推' },
            { text: '05 · 多模态原理与架构谱系', link: '/转岗大模型算法/05-多模态原理与架构谱系' }
          ]
        },
        {
          text: 'B · 主项目与工程（核心）',
          collapsed: false,
          items: [
            { text: '06 · 核心项目：多模态小模型从零训练', link: '/转岗大模型算法/06-核心项目-多模态小模型从零训练' },
            { text: '07 · 训练与推理工程进阶', link: '/转岗大模型算法/07-训练与推理工程进阶' },
            { text: '08 · 评测体系与技术报告', link: '/转岗大模型算法/08-评测体系与技术报告' }
          ]
        },
        {
          text: 'C · 实习、投递与秋招',
          collapsed: false,
          items: [
            { text: '09 · 京东实习期的算法筹码经营', link: '/转岗大模型算法/09-京东实习期的算法筹码经营' },
            { text: '10 · 大模型算法日常实习投递与面试', link: '/转岗大模型算法/10-大模型算法日常实习投递与面试' },
            { text: '11 · 2028 届秋招规划与简历转化', link: '/转岗大模型算法/11-2028届秋招规划与简历转化' },
            { text: '12 · 资源、算力与弹性周计划', link: '/转岗大模型算法/12-资源算力与弹性周计划' }
          ]
        },
        {
          text: '相关链接',
          items: [
            { text: '导师学习路径（Agent/RAG 前置）', link: '/导师学习路径/' },
            { text: '架构师修炼（分布式底座，对应第 07 章）', link: '/架构师修炼/' },
            { text: '面试项目深挖（诚实边界方法论）', link: '/面试项目深挖/' }
          ]
        }
      ],
      '/路线专题/': [
        {
          text: '30 天冲刺训练营',
          items: [
            { text: '专题总览', link: '/路线专题/' },
            { text: '算法专项训练（Day 1-30）', link: '/路线专题/01-算法专项训练' },
            { text: '后端与计算机基础（Day 1-9）', link: '/路线专题/02-后端与计算机基础' },
            { text: '大模型与 Agent 核心能力（Day 8-17）', link: '/路线专题/03-大模型与Agent核心能力' },
            { text: '简历项目改造与面试实战（Day 18-30）', link: '/路线专题/04-简历项目改造与面试实战' }
          ]
        }
      ],
      '/导师学习路径/': [
        {
          text: '导师学习路径',
          items: [
            { text: '总览与章节安排', link: '/导师学习路径/' },
            { text: '00 · Agent 与 Harness 的整体理解', link: '/导师学习路径/00-Agent与Harness的整体理解' },
            { text: '01 · RAG 原理与 LLM 基础', link: '/导师学习路径/01-RAG原理与LLM基础' },
            { text: '02 · RAG 完整原理与 Prompt 工程', link: '/导师学习路径/02-RAG完整原理与Prompt工程' },
            { text: '03 · Function Calling 与 MCP', link: '/导师学习路径/03-FunctionCalling与MCP协议' },
            { text: '04 · ReAct 与 Agent 规划', link: '/导师学习路径/04-ReAct与Agent规划' },
            { text: '05 · Multi-Agent 编排与 LangGraph', link: '/导师学习路径/05-Multi-Agent编排与LangGraph' },
            { text: '06 · Agent 记忆与评测体系', link: '/导师学习路径/06-Agent记忆与评测体系' },
            { text: '07 · 文生视频与 Diffusion', link: '/导师学习路径/07-JD专题-文生视频与Diffusion模型' },
            { text: '08 · LLM 推理优化', link: '/导师学习路径/08-JD专题-LLM推理优化' },
            { text: '09 · LLM 训练流程与微调', link: '/导师学习路径/09-JD专题-LLM训练流程与微调' },
            { text: '10 · AI 应用技术栈速通', link: '/导师学习路径/10-AI应用技术栈速通' },
            { text: '11 · 生成原理零基础学习方案', link: '/导师学习路径/11-JD专题-生成原理零基础学习方案' }
          ]
        }
      ],
      '/学习计划安排/': [
        {
          text: '学习计划',
          items: [
            { text: '总体规划', link: '/学习计划安排/总体规划' },
            { text: '第0阶段：Go 语言基础', link: '/学习计划安排/第0阶段-Go语言基础' },
            { text: '第一阶段：Go 语言深入', link: '/学习计划安排/第一阶段-Go语言深入' },
            { text: '第二阶段：计算机基础强化', link: '/学习计划安排/第二阶段-计算机基础强化' },
            { text: '第三阶段：AI 应用开发基础', link: '/学习计划安排/第三阶段-AI应用开发基础' }
          ]
        }
      ],
      '/第0阶段-Go语言基础/': [
        {
          text: '第0阶段 · Go 语言基础',
          items: [
            { text: '知识点总览', link: '/第0阶段-Go语言基础/' },
            { text: '包与初始化顺序', link: '/第0阶段-Go语言基础/01-包与初始化顺序' },
            { text: 'defer、panic 与 recover', link: '/第0阶段-Go语言基础/02-defer-panic-recover' },
            { text: '变量、常量与零值', link: '/第0阶段-Go语言基础/03-变量常量与零值' },
            { text: '函数、方法与接口满足', link: '/第0阶段-Go语言基础/04-函数与方法' },
            { text: '流程控制与 range 陷阱', link: '/第0阶段-Go语言基础/05-流程控制与range陷阱' },
            { text: '错误处理与基础工程约定', link: '/第0阶段-Go语言基础/06-错误处理与基础工程' }
          ]
        },
        {
          text: '相关链接',
          items: [
            { text: '阶段学习计划', link: '/学习计划安排/第0阶段-Go语言基础' },
            { text: '第一阶段：Go 语言深入', link: '/第一阶段-知识详解/' },
            { text: '代码练习指南', link: '/练习指南' }
          ]
        }
      ],
      '/第一阶段-知识详解/': [
        {
          text: '第一阶段 · 知识详解',
          items: [
            { text: '知识点总览', link: '/第一阶段-知识详解/' },
            { text: 'Slice、Map 与内存布局', link: '/第一阶段-知识详解/Slice-Map与内存布局' },
            { text: 'Interface 底层原理', link: '/第一阶段-知识详解/Interface底层原理' },
            { text: 'String 与字节切片', link: '/第一阶段-知识详解/String与字节切片' },
            { text: 'Go 函数调用与栈详解', link: '/第一阶段-知识详解/Go函数调用与栈详解' },
            { text: 'Go 内存分配详解', link: '/第一阶段-知识详解/Go内存分配详解' },
            { text: 'Go GC 详解', link: '/第一阶段-知识详解/Go GC 详解' },
            { text: 'Go 并发编程详解', link: '/第一阶段-知识详解/Go并发编程详解' },
            { text: 'Go GMP 调度详解', link: '/第一阶段-知识详解/Go GMP 调度详解' },
            { text: 'Go 并发编程问答集', link: '/第一阶段-知识详解/Go并发编程问答集' },
            { text: 'Go Context 详解', link: '/第一阶段-知识详解/Go Context 详解' }
          ]
        },
        {
          text: '相关链接',
          items: [
            { text: '阶段学习计划', link: '/学习计划安排/第一阶段-Go语言深入' },
            { text: '代码练习指南', link: '/练习指南' }
          ]
        }
      ],
      '/后端技术栈强化/': [
        {
          text: '开始',
          items: [
            { text: '模块总览', link: '/后端技术栈强化/' },
            { text: 'S12 消息队列专题（Kafka vs RabbitMQ）', link: '/后端技术栈强化/12-mq/' }
          ]
        },
        {
          text: 'S1 MySQL · 基础',
          collapsed: false,
          items: [
            { text: 'MySQL 入门与库表操作', link: '/后端技术栈强化/01-mysql/基础-MySQL入门与库表操作' },
            { text: 'SQL 语法详解', link: '/后端技术栈强化/01-mysql/基础-SQL语法详解' },
            { text: '表设计与约束范式', link: '/后端技术栈强化/01-mysql/基础-表设计与约束范式' },
            { text: '事务与索引入门', link: '/后端技术栈强化/01-mysql/基础-事务与索引入门' }
          ]
        },
        {
          text: 'S1 MySQL · 深入',
          collapsed: false,
          items: [
            { text: '存储引擎与 B+ 树', link: '/后端技术栈强化/01-mysql/存储引擎与B+树' },
            { text: '事务与 MVCC', link: '/后端技术栈强化/01-mysql/事务与MVCC' },
            { text: '锁机制详解', link: '/后端技术栈强化/01-mysql/锁机制详解' },
            { text: '索引与 SQL 优化', link: '/后端技术栈强化/01-mysql/索引与SQL优化' },
            { text: '慢查询优化实战', link: '/后端技术栈强化/01-mysql/慢查询优化实战' },
            { text: '主从复制与高可用', link: '/后端技术栈强化/01-mysql/主从复制与高可用' },
            { text: '面试题集', link: '/后端技术栈强化/01-mysql/面试题集' }
          ]
        },
        {
          text: 'S2 Redis',
          collapsed: false,
          items: [
            { text: '数据类型与常见用法', link: '/后端技术栈强化/02-redis/数据类型与常见用法' },
            { text: '数据结构底层', link: '/后端技术栈强化/02-redis/数据结构底层' },
            { text: '持久化与高可用', link: '/后端技术栈强化/02-redis/持久化与高可用' },
            { text: '缓存问题与一致性', link: '/后端技术栈强化/02-redis/缓存问题与一致性' },
            { text: '分布式锁与场景', link: '/后端技术栈强化/02-redis/分布式锁与场景' },
            { text: '面试题集', link: '/后端技术栈强化/02-redis/面试题集' }
          ]
        },
        {
          text: 'S3 Kafka',
          collapsed: false,
          items: [
            { text: '架构与存储', link: '/后端技术栈强化/03-kafka/架构与存储' },
            { text: '生产消费语义', link: '/后端技术栈强化/03-kafka/生产消费语义' },
            { text: '可靠性与积压', link: '/后端技术栈强化/03-kafka/可靠性与积压' },
            { text: '面试题集', link: '/后端技术栈强化/03-kafka/面试题集' }
          ]
        },
        {
          text: 'S4 微服务',
          collapsed: false,
          items: [
            { text: '单体拆分与边界设计', link: '/后端技术栈强化/04-microservice/单体拆分与边界设计' },
            { text: '架构与 gRPC', link: '/后端技术栈强化/04-microservice/架构与gRPC' },
            { text: '治理与稳定性', link: '/后端技术栈强化/04-microservice/治理与稳定性' },
            { text: '面试题集', link: '/后端技术栈强化/04-microservice/面试题集' }
          ]
        },
        {
          text: 'S5 高并发场景',
          collapsed: false,
          items: [
            { text: '一致性与故障边界（AP/CP 深挖）', link: '/后端技术栈强化/05-high-concurrency/一致性与故障边界' },
            { text: '场景题（上）：秒杀/红包/ID/一致性', link: '/后端技术栈强化/05-high-concurrency/场景题-上' },
            { text: '场景题（中）：锁/限流/幂等/消息', link: '/后端技术栈强化/05-high-concurrency/场景题-中' },
            { text: '场景题（下）：Feed/点赞/排行/短链', link: '/后端技术栈强化/05-high-concurrency/场景题-下' }
          ]
        },
        {
          text: 'S6 Agent Backend',
          collapsed: false,
          items: [
            { text: '系统设计与串联', link: '/后端技术栈强化/06-agent-backend/系统设计与串联' }
          ]
        },
        {
          text: 'S7 K8s 容器编排',
          collapsed: false,
          items: [
            { text: '架构与核心对象', link: '/后端技术栈强化/07-k8s/架构与核心对象' },
            { text: '调度与控制器', link: '/后端技术栈强化/07-k8s/调度与控制器' },
            { text: '网络与存储', link: '/后端技术栈强化/07-k8s/网络与存储' },
            { text: '高可用与故障排查', link: '/后端技术栈强化/07-k8s/高可用与故障排查' },
            { text: '面试题集', link: '/后端技术栈强化/07-k8s/面试题集' }
          ]
        },
        {
          text: 'S8 分布式理论',
          collapsed: false,
          items: [
            { text: '分布式系统能力全景', link: '/后端技术栈强化/08-distributed/分布式系统能力全景' },
            { text: 'CAP 与 BASE 理论', link: '/后端技术栈强化/08-distributed/CAP与BASE理论' },
            { text: '底层存储与数据同步', link: '/后端技术栈强化/08-distributed/底层存储与数据同步' },
            { text: 'Raft 算法详解', link: '/后端技术栈强化/08-distributed/Raft算法详解' },
            { text: 'etcd 详解与工程实践', link: '/后端技术栈强化/08-distributed/etcd详解与工程实践' },
            { text: '选主机制详解', link: '/后端技术栈强化/08-distributed/选主机制详解' },
            { text: 'gRPC 负载均衡详解', link: '/后端技术栈强化/08-distributed/gRPC负载均衡详解' },
            { text: '网络通信与降级方案', link: '/后端技术栈强化/08-distributed/网络通信与降级方案' },
            { text: '限流与熔断', link: '/后端技术栈强化/08-distributed/限流与熔断' },
            { text: '高可用机制全景', link: '/后端技术栈强化/08-distributed/高可用机制全景' },
            { text: '容灾与备份恢复', link: '/后端技术栈强化/08-distributed/容灾与备份恢复' },
            { text: '面试题集', link: '/后端技术栈强化/08-distributed/面试题集' }
          ]
        },
        {
          text: 'S9 对象存储',
          collapsed: false,
          items: [
            { text: '为什么需要对象存储', link: '/后端技术栈强化/09-object-storage/为什么需要对象存储' },
            { text: '架构与核心机制', link: '/后端技术栈强化/09-object-storage/架构与核心机制' },
            { text: 'S3 API 与 Go 实战', link: '/后端技术栈强化/09-object-storage/S3-API与Go实战' },
            { text: '安全与生产实践', link: '/后端技术栈强化/09-object-storage/安全与生产实践' },
            { text: 'STS 临时凭证', link: '/后端技术栈强化/09-object-storage/STS临时凭证' },
            { text: '面试题集', link: '/后端技术栈强化/09-object-storage/面试题集' }
          ]
        },
        {
          text: 'S10 向量数据库 Milvus',
          collapsed: false,
          items: [
            { text: '向量检索原理', link: '/后端技术栈强化/10-milvus/01-向量检索原理' },
            { text: 'Milvus 架构与核心概念', link: '/后端技术栈强化/10-milvus/02-Milvus架构与核心概念' },
            { text: 'Collection 设计与数据写入', link: '/后端技术栈强化/10-milvus/03-Collection设计与数据写入' },
            { text: '向量索引与检索', link: '/后端技术栈强化/10-milvus/04-向量索引与检索' },
            { text: '一致性、事务与数据管理', link: '/后端技术栈强化/10-milvus/05-一致性事务与数据管理' },
            { text: '部署、监控与生产实践', link: '/后端技术栈强化/10-milvus/06-部署监控与生产实践' },
            { text: 'Milvus Go 实战', link: '/后端技术栈强化/10-milvus/07-Milvus-Go实战' },
            { text: '面试题集', link: '/后端技术栈强化/10-milvus/08-面试题集' }
          ]
        },
        {
          text: 'S11 Elasticsearch 深入',
          collapsed: false,
          items: [
            { text: '为什么需要搜索引擎', link: '/后端技术栈强化/11-elasticsearch/01-为什么需要搜索引擎' },
            { text: '倒排索引与分词', link: '/后端技术栈强化/11-elasticsearch/02-倒排索引与分词' },
            { text: '集群架构与读写路径', link: '/后端技术栈强化/11-elasticsearch/03-集群架构与读写路径' },
            { text: '查询 DSL 与 BM25 打分', link: '/后端技术栈强化/11-elasticsearch/04-查询DSL与BM25打分' },
            { text: '近实时、并发控制与索引重建', link: '/后端技术栈强化/11-elasticsearch/05-近实时并发控制与索引重建' },
            { text: 'Mapping 设计与调优', link: '/后端技术栈强化/11-elasticsearch/06-Mapping设计与调优' },
            { text: '生产运维与故障排查', link: '/后端技术栈强化/11-elasticsearch/07-生产运维与故障排查' },
            { text: 'Go 实战：搜索服务', link: '/后端技术栈强化/11-elasticsearch/08-Go实战-搜索服务' },
            { text: '混合检索与 AI 应用落地', link: '/后端技术栈强化/11-elasticsearch/09-混合检索与AI应用落地' },
            { text: '面试题集', link: '/后端技术栈强化/11-elasticsearch/10-面试题集' }
          ]
        }
      ],
      '/后端技术栈强化/12-mq/': [
        {
          text: 'S12 消息队列专题',
          collapsed: false,
          items: [
            { text: '专题总览', link: '/后端技术栈强化/12-mq/' },
            { text: '01 从零理解消息队列', link: '/后端技术栈强化/12-mq/01-从零理解消息队列' },
            { text: '02 Kafka 架构全景', link: '/后端技术栈强化/12-mq/02-Kafka-架构全景' },
            { text: '03 RabbitMQ 架构全景', link: '/后端技术栈强化/12-mq/03-RabbitMQ-架构全景' },
            { text: '04 可靠性对照', link: '/后端技术栈强化/12-mq/04-可靠性对照' },
            { text: '05 消费语义与顺序', link: '/后端技术栈强化/12-mq/05-消费语义与顺序' },
            { text: '06 能力边界', link: '/后端技术栈强化/12-mq/06-能力边界' },
            { text: '07 选型与面试', link: '/后端技术栈强化/12-mq/07-选型与面试' }
          ]
        },
        {
          text: '相关',
          items: [
            { text: 'S3 Kafka', link: '/后端技术栈强化/03-kafka/架构与存储' },
            { text: 'Kafka 削峰与可靠投递落地', link: '/架构师修炼/05-Kafka削峰与可靠投递落地' }
          ]
        }
      ],
      '/架构师修炼/': [
        {
          text: '开始',
          items: [
            { text: '总览：从单体到百万 QPS', link: '/架构师修炼/' }
          ]
        },
        {
          text: 'A · 方法论：先建判断力',
          collapsed: false,
          items: [
            { text: '00 架构师思维与设计方法论', link: '/架构师修炼/00-架构师思维与设计方法论' },
            { text: '01 QPS 分级与架构演进地图', link: '/架构师修炼/01-QPS分级与架构演进地图' }
          ]
        },
        {
          text: 'B · 演进六阶段（真实落地）',
          collapsed: false,
          items: [
            { text: '02 单体架构的极限与分层', link: '/架构师修炼/02-单体架构的极限与分层' },
            { text: '03 MySQL 主从与读写分离落地', link: '/架构师修炼/03-MySQL主从与读写分离落地' },
            { text: '04 Redis 高可用与缓存体系落地', link: '/架构师修炼/04-Redis高可用与缓存体系落地' },
            { text: '05 Kafka 削峰与可靠投递落地', link: '/架构师修炼/05-Kafka削峰与可靠投递落地' },
            { text: '06 分库分表与在线迁移双写', link: '/架构师修炼/06-分库分表与在线迁移双写' },
            { text: '07 多活容灾与全球化架构', link: '/架构师修炼/07-多活容灾与全球化架构' }
          ]
        },
        {
          text: 'C · 一致性专题（面试重灾区）',
          collapsed: false,
          items: [
            { text: '08 缓存与 DB 一致性落地', link: '/架构师修炼/08-缓存与DB一致性落地' },
            { text: '09 分布式事务与最终一致落地', link: '/架构师修炼/09-分布式事务与最终一致落地' },
            { text: '10 etcd 与 Raft 选主租约落地', link: '/架构师修炼/10-etcd与Raft选主租约落地' },
            { text: '11 幂等去重与 Exactly-Once', link: '/架构师修炼/11-幂等去重与ExactlyOnce' }
          ]
        },
        {
          text: 'D · 稳定性与工程落地',
          collapsed: false,
          items: [
            { text: '12 限流熔断降级与背压', link: '/架构师修炼/12-限流熔断降级与背压' },
            { text: '13 容量规划压测与故障演练', link: '/架构师修炼/13-容量规划压测与故障演练' },
            { text: '14 备份恢复与故障复盘', link: '/架构师修炼/14-备份恢复与故障复盘' }
          ]
        },
        {
          text: 'E · 综合实战',
          collapsed: false,
          items: [
            { text: '15 案例：AI 剪辑任务平台架构', link: '/架构师修炼/15-案例-AI剪辑任务平台架构' },
            { text: '16 案例：Feed 与社区互动架构', link: '/架构师修炼/16-案例-Feed与社区互动架构' },
            { text: '17 面试：白板架构设计与追问链', link: '/架构师修炼/17-面试-白板架构设计与追问链' },
            { text: '18 实验手册：Go 落地实验', link: '/架构师修炼/18-实验手册-Go落地实验' }
          ]
        },
        {
          text: 'F · 性能调优实战（pprof）',
          collapsed: false,
          items: [
            { text: '19 总览：从火焰图到架构决策', link: '/架构师修炼/19-pprof实战/' },
            { text: '01 观测体系与 pprof 原理', link: '/架构师修炼/19-pprof实战/01-观测体系与pprof原理' },
            { text: '02 CPU 火焰图实战', link: '/架构师修炼/19-pprof实战/02-CPU火焰图实战' },
            { text: '03 内存与 GC 实战', link: '/架构师修炼/19-pprof实战/03-内存与GC实战' },
            { text: '04 goroutine 与锁阻塞实战', link: '/架构师修炼/19-pprof实战/04-goroutine与锁阻塞实战' },
            { text: '05 常见问题排查手册', link: '/架构师修炼/19-pprof实战/05-常见问题排查手册' },
            { text: '06 生产环境 pprof 实践', link: '/架构师修炼/19-pprof实战/06-生产环境pprof实践' },
            { text: '07 实战案例集', link: '/架构师修炼/19-pprof实战/07-实战案例集' },
            { text: '08 面试题与追问链', link: '/架构师修炼/19-pprof实战/08-面试题与追问链' }
          ]
        },
        {
          text: '相关链接',
          items: [
            { text: '后端技术栈强化（组件原理）', link: '/后端技术栈强化/' },
            { text: '分布式系统面试详解（理论）', link: '/第二阶段-知识详解/分布式系统面试详解' },
            { text: 'K8s Code 教程（部署编排）', link: '/k8s-code教程/' }
          ]
        }
      ],
      '/microservice-code教程/': [
        {
          text: '阶段一 · 把 gRPC 学完整',
          items: [
            { text: '教程首页与路线图', link: '/microservice-code教程/' },
            { text: '01 环境与项目骨架', link: '/microservice-code教程/01-环境与项目骨架' },
            { text: '02 gRPC 四种 RPC 与流式', link: '/microservice-code教程/02-gRPC四种RPC与流式' },
            { text: '03 拦截器与 Metadata 鉴权', link: '/microservice-code教程/03-拦截器与Metadata鉴权' },
            { text: '04 Deadline、取消与错误码', link: '/microservice-code教程/04-Deadline取消与错误码' },
            { text: '05 健康检查、连接与 TLS', link: '/microservice-code教程/05-健康检查连接与TLS' },
            { text: '06 Proto 兼容性与版本演进', link: '/microservice-code教程/06-Proto兼容性与版本演进' }
          ]
        },
        {
          text: '阶段二 · 分布式服务治理',
          items: [
            { text: '07 注册发现与客户端负载均衡', link: '/microservice-code教程/07-注册发现与客户端负载均衡' },
            { text: '08 超时重试、指数退避与幂等', link: '/microservice-code教程/08-超时重试指数退避与幂等' },
            { text: '09 熔断、限流与优雅停机', link: '/microservice-code教程/09-熔断限流与优雅停机' }
          ]
        },
        {
          text: '阶段三 · 分布式数据与消息',
          items: [
            { text: '10 Kafka 可靠投递与幂等消费', link: '/microservice-code教程/10-Kafka可靠投递与幂等消费' },
            { text: '11 重试、死信与事务性 Outbox', link: '/microservice-code教程/11-重试死信与Outbox' },
            { text: '12 Saga 与最终一致性', link: '/microservice-code教程/12-Saga与最终一致性' }
          ]
        },
        {
          text: '阶段四 · 可观测性与部署',
          items: [
            { text: '13 OpenTelemetry 全链路追踪', link: '/microservice-code教程/13-OpenTelemetry全链路追踪' },
            { text: '14 Prometheus 指标与 Grafana', link: '/microservice-code教程/14-Prometheus指标与Grafana' },
            { text: '15 K8s 部署、探针、滚动发布与 HPA', link: '/microservice-code教程/15-K8s部署探针滚动发布与HPA' }
          ]
        },
        {
          text: '验收与面试',
          items: [
            { text: '16 实战验收：8 项清单', link: '/microservice-code教程/16-实战验收8项清单' },
            { text: '17 面试题集', link: '/microservice-code教程/17-面试题集' }
          ]
        },
        {
          text: '相关链接',
          items: [
            { text: 'S4 微服务（理论）', link: '/后端技术栈强化/04-microservice/架构与gRPC' },
            { text: 'S8 分布式（理论）', link: '/后端技术栈强化/08-distributed/分布式系统能力全景' },
            { text: 'K8s Code 教程（部署编排）', link: '/k8s-code教程/' }
          ]
        }
      ],
      '/k8s-code教程/': [
        {
          text: 'K8s Code 教程',
          items: [
            { text: '教程首页与路线图', link: '/k8s-code教程/' },
            { text: '01 环境准备与 kubectl 速查', link: '/k8s-code教程/01-环境准备与kubectl速查' },
            { text: '02 Pod 与容器生命周期', link: '/k8s-code教程/02-Pod与容器生命周期' },
            { text: '03 Deployment 与滚动发布', link: '/k8s-code教程/03-Deployment与滚动发布' },
            { text: '04 Service/Ingress/DNS', link: '/k8s-code教程/04-Service-Ingress与DNS' },
            { text: '05 配置与存储', link: '/k8s-code教程/05-配置与存储-ConfigMap-Secret-PV' },
            { text: '06 资源管理与 HPA/Job', link: '/k8s-code教程/06-资源管理与HPA-Job' },
            { text: '07 client-go：连接与 CRUD', link: '/k8s-code教程/07-client-go编程-连接与CRUD' },
            { text: '08 client-go：Informer 与 Workqueue', link: '/k8s-code教程/08-client-go编程-Informer与Workqueue' },
            { text: '09 手写 Controller', link: '/k8s-code教程/09-手写Controller实战' },
            { text: '10 CRD 与 Operator', link: '/k8s-code教程/10-CRD与Operator开发' },
            { text: '11 调度器深入', link: '/k8s-code教程/11-调度器深入' },
            { text: '12 网络与安全深入', link: '/k8s-code教程/12-网络与安全深入' },
            { text: '13 故障排查与生产实践', link: '/k8s-code教程/13-故障排查与生产实践' },
            { text: '14 面试题集', link: '/k8s-code教程/14-面试题集' }
          ]
        }
      ],
      '/练习指南': [
        {
          text: '代码练习',
          items: [
            { text: '练习指南', link: '/练习指南' },
            { text: '习题集和答案', link: '/习题集和答案/' }
          ]
        },
        {
          text: '相关链接',
          items: [
            { text: '知识点总览', link: '/第一阶段-知识详解/' },
            { text: '第一阶段学习计划', link: '/学习计划安排/第一阶段-Go语言深入' }
          ]
        }
      ],
      '/本地开发与部署': [
        {
          text: '开发与部署',
          items: [
            { text: '本地开发与部署', link: '/本地开发与部署' },
            { text: '练习指南', link: '/练习指南' },
            { text: '习题集和答案', link: '/习题集和答案/' }
          ]
        }
      ],
      '/第二阶段-知识详解/': [
        {
          text: '第二阶段 · 计算机基础',
          items: [
            { text: '知识点总览', link: '/第二阶段-知识详解/' },
            { text: '操作系统面试详解', link: '/第二阶段-知识详解/操作系统面试详解' },
            { text: '计算机网络面试详解', link: '/第二阶段-知识详解/计算机网络面试详解' },
            { text: '分布式系统面试详解', link: '/第二阶段-知识详解/分布式系统面试详解' }
          ]
        },
        {
          text: '相关链接',
          items: [
            { text: '阶段学习计划', link: '/学习计划安排/第二阶段-计算机基础强化' },
            { text: '代码练习指南', link: '/练习指南' }
          ]
        }
      ],
      '/习题集和答案/': buildExerciseSidebar(),
      '/项目实战/agent-harness/': [
        {
          text: 'AI Agent Harness',
          items: [
            { text: '项目首页', link: '/项目实战/agent-harness/' },
            { text: '学习笔记', link: '/项目实战/agent-harness/学习笔记' },
            { text: '项目设计', link: '/项目实战/agent-harness/项目设计' }
          ]
        },
        {
          text: '相关链接',
          items: [
            { text: '阶段学习计划', link: '/学习计划安排/第三阶段-AI应用开发基础' },
            { text: '第三阶段总览', link: '/项目实战/' },
            { text: 'RAG 文档问答系统', link: '/项目实战/docs-rag/' }
          ]
        }
      ],
      '/项目实战/mewcode/': [
        {
          text: 'MewCode · 终端 AI Agent',
          items: [
            { text: '项目首页', link: '/项目实战/mewcode/' },
            { text: '项目设计（ADR）', link: '/项目实战/mewcode/项目设计' }
          ]
        },
        {
          text: '面试讲解（按阅读顺序）',
          collapsed: false,
          items: [
            { text: '01 · 项目全景与面试开场', link: '/项目实战/mewcode/01-项目全景与面试开场' },
            { text: '02 · 架构分层与依赖设计', link: '/项目实战/mewcode/02-架构分层与依赖设计' },
            { text: '03 · Agent 内核与 ReAct 循环', link: '/项目实战/mewcode/03-Agent内核与ReAct循环' },
            { text: '04 · 工具系统与执行编排', link: '/项目实战/mewcode/04-工具系统与执行编排' },
            { text: '05 · 权限与安全护栏', link: '/项目实战/mewcode/05-权限与安全护栏' },
            { text: '06 · 上下文工程与压缩', link: '/项目实战/mewcode/06-上下文工程与压缩' },
            { text: '07 · 记忆、会话与项目指令', link: '/项目实战/mewcode/07-记忆会话与项目指令' },
            { text: '08 · 扩展机制：MCP / Skill / Hook', link: '/项目实战/mewcode/08-扩展机制-MCP-Skill-Hook' },
            { text: '09 · SubAgent 与后台任务', link: '/项目实战/mewcode/09-SubAgent与后台任务' },
            { text: '10 · 多协议抽象与提示工程', link: '/项目实战/mewcode/10-多协议抽象与提示工程' },
            { text: '11 · TUI 与 Go 并发模型', link: '/项目实战/mewcode/11-TUI与Go并发模型' }
          ]
        },
        {
          text: '冲刺与进阶',
          collapsed: false,
          items: [
            { text: '12 · 面试追问题库（120 问）', link: '/项目实战/mewcode/12-面试追问题库' },
            { text: '13 · 企业级 Agent 平台方案', link: '/项目实战/mewcode/13-企业级Agent平台方案' }
          ]
        },
        {
          text: '附录 · 源码深度分析',
          collapsed: true,
          items: [
            { text: '附录说明与索引', link: '/项目实战/mewcode/附录-源码深度分析/' },
            { text: 'A1 · LLM 协议层', link: '/项目实战/mewcode/附录-源码深度分析/A1-LLM协议层' },
            { text: 'A2 · 权限系统', link: '/项目实战/mewcode/附录-源码深度分析/A2-权限系统' },
            { text: 'A3 · 上下文与记忆', link: '/项目实战/mewcode/附录-源码深度分析/A3-上下文与记忆' },
            { text: 'A4 · 扩展机制', link: '/项目实战/mewcode/附录-源码深度分析/A4-扩展机制' },
            { text: 'A5 · 工具系统', link: '/项目实战/mewcode/附录-源码深度分析/A5-工具系统' },
            { text: 'A6 · TUI 与提示工程', link: '/项目实战/mewcode/附录-源码深度分析/A6-TUI与提示工程' }
          ]
        },
        {
          text: '相关链接',
          items: [
            { text: '第三阶段总览', link: '/项目实战/' },
            { text: 'AI Agent Harness 蓝图', link: '/项目实战/agent-harness/' },
            { text: '主流 Agent 拆解', link: '/主流agent拆解/' }
          ]
        }
      ],
      '/主流agent拆解/': [
        {
          text: '主流 Agent 拆解',
          items: [
            { text: '拆解总览与三框架对照', link: '/主流agent拆解/' }
          ]
        },
        {
          text: 'pi · 开源 Agent Harness',
          collapsed: false,
          items: [
            { text: '项目全景', link: '/主流agent拆解/pi/' },
            { text: '01 核心机制：Agent Loop', link: '/主流agent拆解/pi/核心机制' },
            { text: '02 LLM 抽象层', link: '/主流agent拆解/pi/LLM抽象层' },
            { text: '03 工程化落地', link: '/主流agent拆解/pi/工程化落地' },
            { text: '04 Go 落地与面试', link: '/主流agent拆解/pi/Go落地与面试' }
          ]
        },
        {
          text: 'Eino · Go 编排框架',
          collapsed: false,
          items: [
            { text: '① 全景图', link: '/主流agent拆解/eino/' },
            { text: '② 核心机制', link: '/主流agent拆解/eino/核心机制' },
            { text: '③ 对照与面试', link: '/主流agent拆解/eino/对照与面试' }
          ]
        },
        {
          text: 'LangGraph · Python 编排框架',
          collapsed: false,
          items: [
            { text: '① 全景图', link: '/主流agent拆解/langgraph/' },
            { text: '② 核心机制', link: '/主流agent拆解/langgraph/核心机制' },
            { text: '③ 对照与面试', link: '/主流agent拆解/langgraph/对照与面试' }
          ]
        },
        {
          text: '相关链接',
          items: [
            { text: '第三阶段总览', link: '/项目实战/' },
            { text: 'AI Agent Harness 项目', link: '/项目实战/agent-harness/' },
            { text: 'RAG 文档问答系统', link: '/项目实战/docs-rag/' }
          ]
        }
      ],
      '/项目实战/docs-rag/': [
        {
          text: 'RAG 文档问答系统',
          items: [
            { text: '项目首页', link: '/项目实战/docs-rag/' },
            { text: '学习笔记', link: '/项目实战/docs-rag/学习笔记' },
            { text: '项目设计', link: '/项目实战/docs-rag/项目设计' },
            { text: '多模态文档处理逻辑', link: '/项目实战/docs-rag/多模态文档处理逻辑' },
            { text: 'Rag 的 13 种分块策略', link: '/项目实战/docs-rag/Rag的13种分块策略' },
            { text: '落地化的 RAG 系统优化策略', link: '/项目实战/docs-rag/落地化的RAG系统优化策略' }
          ]
        },
        {
          text: '相关链接',
          items: [
            { text: '阶段学习计划', link: '/学习计划安排/第三阶段-AI应用开发基础' },
            { text: '第三阶段总览', link: '/项目实战/' }
          ]
        }
      ],
      '/项目实战/': [
        {
          text: '第三阶段 · AI 应用开发',
          items: [
            { text: '阶段总览', link: '/项目实战/' },
            { text: 'MewCode · 终端 AI Agent', link: '/项目实战/mewcode/' },
            { text: 'RAG 文档问答系统', link: '/项目实战/docs-rag/' },
            { text: 'AI Agent Harness', link: '/项目实战/agent-harness/' },
            { text: '主流 Agent 拆解', link: '/主流agent拆解/' }
          ]
        }
      ]
    },

    socialLinks: [
      { icon: 'github', link: 'https://github.com/Bin-hy/go-campus' }
    ],

    search: {
      provider: 'local',
      options: {
        translations: {
          button: {
            buttonText: '搜索文档',
            buttonAriaLabel: '搜索文档'
          },
          modal: {
            noResultsText: '没有找到相关结果',
            resetButtonTitle: '清除查询条件',
            footer: {
              selectText: '选择',
              navigateText: '切换',
              closeText: '关闭'
            }
          }
        }
      }
    },

    outline: {
      level: [2, 3],
      label: '本页目录'
    },
    docFooter: {
      prev: '上一篇',
      next: '下一篇'
    },
    lastUpdated: {
      text: '最后更新于',
      formatOptions: {
        dateStyle: 'medium',
        timeStyle: 'short'
      }
    },
    returnToTopLabel: '返回顶部',
    sidebarMenuLabel: '目录',
    darkModeSwitchLabel: '主题',
    lightModeSwitchTitle: '切换到浅色模式',
    darkModeSwitchTitle: '切换到深色模式',
    footer: {
      message: '持续学习，持续构建。',
      copyright: 'GoCampus Learning Notes'
    }
  }
}))
