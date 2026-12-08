# AI Infra 记忆星图 · Neural Memory Atlas (React + TypeScript + Vite)

将 72 个高价值 AI Infra 开源项目与闭源/厂商性能剖析利器，按 **7 大星系领域**、**88 条上下游语义依赖连线** 与 **5 条实战记忆回路** 组织成的交互式记忆图谱应用。

## 核心特性

1. **星云力导向记忆图谱 (`ConstellationCanvas`)**
   - 60fps HTML5 HiDPI Canvas 力导向星轨物理引擎 + 深空视差闪烁星场
   - **1-Hop / 2-Hop 记忆扩散切换**：一键切换查看直接上下游或跨层二跳生态链
   - **开源 vs 闭源视觉区分**：圆形发光星体代表开源项目，金色边框菱形晶核代表闭源/厂商官方性能剖析利器（如 `Nsight Systems`、`Nsight Compute`、`MindStudio`、`VTune`、`DCGM`）
   - **光子脉冲突触连线**：沿依赖方向流动的动态光子能量粒子与线上语义关系胶囊标签
   - **实时星域雷达小地图 (`Minimap`)**：左下角实时显示全局 7 大星系与当前视口坐标框
2. **五大实战记忆回路与自动巡航导览 (`CircuitsPlaybookView`)**
   - 支持 **算子炼丹进化链 / 数据中心级 PD 分离栈 / RLVR 与 MoE 训练栈 / 自顶向下五步性能排障 SOP / 低成本单机异构工具箱** 自动镜头巡航与分站讲解
3. **个人记忆点亮追踪 (`localStorage`)**
   - 支持将任意节点标记为「已点亮掌握」，画布实时渲染金色虚线荣誉环，顶部实时统计全栈掌握度百分比
4. **多维视图与 `Ctrl+K` 瞬移搜索**
   - 支持 **星云图谱 / 七层架构蓝图 / 记忆回路 / 全景对比矩阵** 四种模式无缝切换，以及 `Ctrl+K`（或 `/`）全局模糊检索直达

## 本地运行与打包

```bash
npm install
npm run dev      # 启动本地开发服务器 (http://localhost:5173)
npm run build    # 生成静态站点产物至 dist/ 目录（已配置相对路径 base: './'，可挂载至任意子路径）
```

## 部署到个人博客 / GitHub Pages

由于 `vite.config.ts` 已配置 `base: './'`，`npm run build` 产出的 `dist/` 文件夹可直接复制到任何静态博客（如 Hexo / Jekyll / Hugo / GitHub Pages）的子目录（例如 `/ai-infra/`）中直接访问，无需后端服务。
