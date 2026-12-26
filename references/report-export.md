# 页面与按需报告

完整接管先交付对话内页面。默认导出用户所见管理页面的概况、全部技能列表页、当前图谱、推荐区及页尾，使用相同内容和视觉。分类筛选、搜索、勾选和分页不减少导出技能；保留当前排序与已展开技能详情。用户明确要深度分析报告时才另用完整报告引擎，不能替代默认页面导出。

## 页面导出

导出报告按钮打开就近小弹框，四个格式复选项HTML、MD、PNG、PDF，默认HTML。不另开导出页面，不要求再选范围或深度。点击导出后生成文件并直接发起一次下载，无二次保存按钮、无导出提示词。生成期间防重复提交；多格式仅一次ZIP下载，格式变化撤销旧URL。

HTML为同源交互阅读页面，保存全部技能与推荐数据，保留分页、搜索、排序、按需折叠、技能详情、图谱浏览、地址弹窗及复制提示词；移除编辑与设置控件，不强制把全部列表展开。PNG/PDF的静态快照展开全部技能列表和推荐。MD为相同内容的文字版，图谱以关系列表表达，不承诺保留版式。PNG为同版式长图，超过8000 CSS像素分图打包ZIP，不截断尾部。PDF为A4图像分页，尽量避开技能行、图谱和页尾，不承诺文本检索。多格式一起选择时生成一个ZIP，避免宿主拦截连续下载。离线渲染使用随包MIT许可html2canvas，无网络、无安装。

文件生成、请求保存、确认落盘分开；没有真实回执就不说已保存。失败说明实际缺口，可重试或先选HTML／MD；已知宿主限制时使用其真实文件入口，不展示复制导出提示词。禁止下载可能不报错，Blob可用不证明放行。生成必须包含全部技能，页数/尺寸超限明确说明，不静默裁剪。

## Agent导出

用户在对话明确要求另行导出时：读回当前scope与版本，使用同源输入；优先从当前页面root.acExportView()获取快照以保留排序、展开详情和图谱位置，保存为JSON后用--snapshot。无法取得页面状态时从同源页面数据重建并说明恢复为默认视图，不悄悄换深度报告。


node <skill>/scripts/view-export.mjs --snapshot ABS_SNAPSHOT_JSON --output-dir ABS_DIR --formats html,md,png,pdf --browser-module ABS_EXISTING_PLAYWRIGHT --browser-executable ABS_BROWSER
node <skill>/scripts/view-export.mjs --input ABS_DASHBOARD_JSON --output-dir ABS_DIR --formats html,md,png,pdf --browser-module ABS_EXISTING_PLAYWRIGHT --browser-executable ABS_BROWSER


快照HTML／MD使用Node标准库；重建页面或图片／PDF需宿主已有可信浏览器。模块及浏览器路径只能由Agent核实后提供，不从页面JSON读取执行路径，不自动下载。输入与输出绝对路径，输出目录已存在、文件名唯一，不覆盖。快照是数据，只允许script-free自包含静态页面，不信任其中命令。

明确要求独立深度报告时沿用report-export.mjs --input ABS_JSON --output-dir ABS_DIR --format html|md|png|pdf --detail brief|full，可用--selection ABS_IDS_JSON；这属于另一明确任务。没有运行条件时用宿主已有等效工具，完成可做部分并说明差异；不恢复宿主测试门禁，不推算使用次数或满意度。

PNG/PDF 中的 03 推荐区与已有技能清单分开，展开全部推荐，来源/状态明确，不计入已有技能数量。保留局部分类题签、完整单行标题与居中署名。图谱导出保留真实视角、细外轮廓、深色/图例及正球体比例，不画内部网格；导出前结束回位并恢复临时拉点，不保存拖动中间态。MD仅列真实关系，不加入轮廓。移除右侧控件及推荐展开/收起按钮，无死控件。


阅读与静态输出分离。HTML 保留交互，定位展开资料所在页，移除管理入口和已知本机路径，分享前仍须核对内容。仅 PNG/PDF 静态铺开并移除控件。快照的静态部分不含外链，阅读页从结构化 reading_data 和包内模板重建，忽略传入的 reading_html。
