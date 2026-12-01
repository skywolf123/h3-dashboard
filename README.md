# H3-Panel — H3 视频生成 Web 控制台

[h3-ncnn-vulkan](https://github.com/nihui/h3-ncnn-vulkan) 的 Web 控制面板。
一个无依赖的 Python 单文件 + 静态前端。面板会扫描 GPU、维护任务队列和结果画廊。

> 本仓库是 [Z0ntiQ/h3-dashboard](https://github.com/Z0ntiQ/h3-dashboard) 的**简体中文汉化 fork**。
> 原版俄语说明保留在 [README.ru.md](README.ru.md)。

## 功能

- **显卡选择**：列出各卡的实时温度与空闲显存，通过 `nvidia-smi` 探测。
- **四种模式**：`t2va`（文生视频）、`fl2va`（首尾帧）、`ref2va`（多模态参考）、`refine`（视频增强），在左侧图标栏切换。
- **手动宽高 + 预设**：服务端校验宽高必须是 32 的倍数。
- **任务队列**：显示进度、失败原因和对应处理建议。
- **结果画廊**：可直接删除成品文件。
- **预设与模板**：预设（`safe-2060` / `test-fast` / `quality-1280`）、提示词模板、LoRA、refine 强度、VRAM/RAM 预算。
- **完整 JSON API**：便于外部测试，每条命令都会 readback 回读确认。

## 汉化说明

本 fork 相对原版的改动：

| 文件 | 改动 |
|---|---|
| `dashboard/web/index.html` | 标签、占位符、弹窗全部中文化，`lang` 改为 `zh-CN` |
| `dashboard/web/app.js` | 状态文案、队列/画廊、上传提示、GPU 卡片、输入槽位名中文化 |
| `dashboard/web/presets.json` | 新增 `label_zh`（保留 `label_ru`） |
| `dashboard/web/prompts.json` | 新增 `label_zh`（保留 `label_ru`） |
| `dashboard/server.py` | 报错、校验、失败建议文案中文化；`snapshot()` 新增下发 `label_zh` |

**刻意保留的**：提示词模板正文仍是英文 —— H3 对英文提示词的响应最稳定，翻译会影响出片效果。

## 运行

```bash
python dashboard/server.py --port 8790 --root <生成器目录>
# 浏览器打开 http://<host>:8790/
```

`--root` 指向包含 `h3-ncnn-vulkan.exe` 和 `models/` 的目录。

没有装 Python 的话，可以用 [uv](https://docs.astral.sh/uv/)：

```powershell
uv run --python 3.13 python dashboard/server.py --port 8790 --root E:\AI-VideoGen\H3\app\h3-ncnn-vulkan-20261127-windows
```

Windows 启动器 `H3-Panel.exe`（C#，无依赖）会启动服务、驻留托盘图标并写 `logs/panel.log`，源码在 `build/H3-Panel.cs`。

## 测试

```bash
python TESTS/matrix.py   # 26 项「命令 → 回读」校验，跑两轮
```

API 契约见 [SPEC.md](SPEC.md)。

## 目录结构

```
dashboard/server.py   # 核心：API、队列、GPU 探测、校验
dashboard/web/        # 前端 v4「工作台」：index.html、app.js、style.css
TESTS/matrix.py       # 按 SPEC 写的验收矩阵
design/               # 设计稿 v1–v4
reference-readme.md   # 生成器 h3-ncnn-vulkan（nihui）的 README 存档
```

## 安全提示

面板会在本机启动 HTTP 服务，并且能调用生成器可执行文件。默认监听 `0.0.0.0`，如需对外暴露请自行加鉴权与防火墙规则。

## 许可

MIT。生成器 `h3-ncnn-vulkan` 是 nihui 的独立项目，不在本仓库内。
