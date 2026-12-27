# 无职转生 · 远行手记
**开发中 · M6-A** · **Journey Notes** · 浏览器 3D 探索游戏 · 简体中文 / English

从布耶纳村的小路出发，去风港划船，再到王都亚尔斯的白银宫庭院喝下午茶。靠近感兴趣的地方，跟随提示互动，沿途的风味与见闻会逐渐填满你的旅行手记。

![布耶纳村的乡间小路，来自早期 M1 版本](docs/screenshot-m1.png)

*布耶纳村早期画面（M1）。本仓库收录 2026 年 12 月 27 日 22:40 的 M6-A 开发快照。*

## 第一次出发

使用 Node.js 22.24 或兼容的更新版本，在项目目录运行以下命令。

```sh
npm ci
npm run dev
```

用支持 WebGL 2 的桌面浏览器打开终端显示的本地地址。按 **WASD** 或方向键移动，靠近路标按 **E** 互动，按 **J** 翻阅手记，按 **L** 切换中英文。

世界地图目前可往返布耶纳村、风港和王都亚尔斯。王都已开放圆形城墙广场和白银宫庭院，其他区域仍在开发。

## 构建与开发

运行 `npm run build` 生成静态站点，再用 `npm run preview` 预览。构建产物在 `dist/`，可部署到子目录。

| 想修改的内容 | 从这里开始 |
| --- | --- |
| 场景和地标 | [src/scenes](src/scenes/) |
| 移动、交互与本地存档 | [src/systems](src/systems/) |
| 手记和地图界面 | [src/ui](src/ui/) |
| 中英文文案 | [src/i18n](src/i18n/) |

地图、声音与资料工具分别维护在 `journey-atlas`、`journey-audio`、`journey-data`。运行此快照只需安装本仓库声明的依赖。


## 相关项目

[地图集](https://github.com/tianyanwuduo/journey-atlas) · [声音工具](https://github.com/tianyanwuduo/journey-audio) · [双语资料](https://github.com/tianyanwuduo/journey-data)

## 关于项目

本项目是《无职转生》的非官方同人作品，与原作权利方无关联。原作名称、角色和世界观等相关权利归各自权利人所有。

仅原创程序代码按 [MIT](LICENSE) 开源。同人文本、角色、地图内容、美术及音频样本等不在授权范围内，详见[授权范围](NOTICE.md)。
