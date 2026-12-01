# h3-dashboard 简体中文汉化版

[h3-ncnn-vulkan](https://github.com/nihui/h3-ncnn-vulkan) 的 Web 控制面板**简体中文汉化版**，fork 自 [Z0ntiQ/h3-dashboard](https://github.com/Z0ntiQ/h3-dashboard)。

原版界面是俄语外壳 + 英文动态文案混排，本 fork 把界面统一为简体中文，功能与接口保持完全一致。

## 本 fork 改了什么

| 文件 | 改动 |
|---|---|
| `dashboard/web/index.html` | 全部标签、占位符、弹窗文案改为中文，`lang` 改为 `zh-CN` |
| `dashboard/web/app.js` | 状态文案、队列/画廊、上传提示、GPU 卡片、输入槽位名称等改为中文；模板与预设优先读 `label_zh` |
| `dashboard/web/presets.json` | 新增 `label_zh`（保留原 `label_ru`） |
| `dashboard/web/prompts.json` | 新增 `label_zh`（保留原 `label_ru`） |

**没有改的**：

- **提示词模板正文保持英文原样**。H3 对英文提示词的响应最稳定，翻译会改变出片效果。
- **`dashboard/server.py` 未改**，所以服务端返回的校验错误、失败建议等文案仍是原版的俄语/英文，会显示在界面上。这一块留待后续版本。

## 运行

面板只是一个本机 Web 前端，本身不推理，需要 `h3-ncnn-vulkan` 就位。

```bash
# 生成器目录（里面要有 h3-ncnn-vulkan.exe 和 models/）
python dashboard/server.py --port 8790 --root <生成器目录>

# 然后浏览器打开 http://127.0.0.1:8790/
```

Windows 上没有装 Python 的话，可以用 [uv](https://docs.astral.sh/uv/)：

```powershell
uv run --python 3.13 python dashboard/server.py --port 8790 --root E:\AI-VideoGen\H3\app\h3-ncnn-vulkan-20261127-windows
```

## 安全提示

面板会在本机启动 HTTP 服务，并且能调用生成器可执行文件。默认只监听本机；如需对外暴露请自行加鉴权与防火墙规则。

## 许可

MIT，与原项目一致。原项目版权归 Z0ntiQ；本汉化仅修改界面文案。
