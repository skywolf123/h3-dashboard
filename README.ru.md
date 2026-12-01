# H3-Panel — веб-панель генерации видео H3

Управляющая веб-панель над [h3-ncnn-vulkan](https://github.com/nihui/h3-ncnn-vulkan).
Один Python-файл без зависимостей + статический фронт. Панель сканирует GPU,
ведёт очередь задач и галерею результатов.

> Это исходный README автора [Z0ntiQ/h3-dashboard](https://github.com/Z0ntiQ/h3-dashboard),
> сохранённый в этом форке без изменений. Китайский перевод — в [README.md](README.md).

Web control panel for [h3-ncnn-vulkan](https://github.com/nihui/h3-ncnn-vulkan): GPU picker,
modes, queue, gallery. Python standard library only.

## Возможности

- Выбор GPU: список карт с температурами и свободной памятью, зонд через `nvidia-smi`.
- Режимы: `t2va`, `fl2va`, `ref2va`, `refine` — переключение иконками в рейле.
- Ручной размер кадра W×H + пресеты, серверная валидация кратности 32.
- Очередь задач с прогрессом, причиной падения и рекомендацией решения.
- Галерея результатов с удалением файла.
- Пресеты (`safe-2060`, `draft`), шаблоны промптов, LoRA, refine, бюджеты VRAM/RAM.
- Полное JSON-API для внешнего тестирования: каждая команда подтверждается readback.

## Запуск

```
python dashboard/server.py --port 8790 --root <каталог-продукта>
# открыть http://<host>:8790/
```

Windows-загрузчик `H3-Panel.exe` (C#, без зависимостей) стартует сервер,
держит иконку в трее, пишет `logs/panel.log`. Исходник — `build/H3-Panel.cs`.

## Тесты

```
python TESTS/matrix.py   # 26 проверок «команда → readback», два прогона
```

Контракт API — [SPEC.md](SPEC.md).

## Структура

```
dashboard/server.py   # ядро: API, очередь, зонд GPU, валидация
dashboard/web/        # фронт v4 «Верстак»: index.html, app.js, style.css
TESTS/matrix.py       # приёмочная матрица по SPEC
design/               # дизайн-макеты v1–v4
reference-readme.md   # README генератора h3-ncnn-vulkan (nihui)
```

## Лицензия

MIT. Генератор `h3-ncnn-vulkan` — отдельный проект (nihui), в репозиторий не входит.
