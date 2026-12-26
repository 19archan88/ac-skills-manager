# 分类、候选与例外

分类可重叠，清单去重。来源、发布者、用户创建关系、功能角色和采用状态分别存储。来源标签不改变权限、质量或删除政策。

| 类别 | 可落地的依据 | 缺证与确认 |
| --- | --- | --- |
| 内置 | 当前Agent交付清单、管理元数据或可核实说明支持随环境提供 | 小管家依当前宿主交付证据先判断并解释，用户可选复核；仅在该环境有效。只有路径／名称不够，用户说明也应与环境证据分开 |
| 平台 | 从当前Agent配套平台／市场推荐或安装的记录 | 推荐、收藏、已安装分别记；不是该Agent配套市场不归此环境的平台类；无渠道记录询问用户 |
| 官方 | 正规厂商官方公开发布，官方域名、已核实组织或发布记录支持其身份 | 包含当前与外部厂商；用户提供线索未核实可显示“用户说明，待核实”。名称、头像和自称不足以证明 |
| 精选 | 用户从社区、托管平台、个人开发者等外部途径获得 | 按本产品定义是获取类别，不代表高星、安全或实测优质；官方仓库获取可同时属官方与精选 |
| 自建 | 用户明确创建／借助模型创建，或用户确认的辨认规则命中且无例外 | 单凭ac前缀不能推断陌生用户的创作。仅改配置不自动成为原创；独立衍生维护经用户确认，保留上游 |
| 元技能 | 主要对象为Skill创建、发现、评测、维护或管理 | 功能角色，可与任意来源并存；偶尔调用其他Skill不等于元技能 |
| 候选 | 用户明确标为待测试／改造／转正，或命中已确认候选规则 | 独立采用状态，可未安装；无候选标记不等于正式。失败、未知来源或待分类不自动候选化 |

每次判断保存依据类型（观察、用户确认、推测）、对象、环境、规则版本／ID和观察时间。不存在可靠依据就显示待确认或未知；不让用户承担机器本可查明的工作，但用户意图必须由用户表达。

## 命名规则与用户例外

首次使用实际命中示例确认规则意图，字段由已核实宿主元数据适配，不向用户暴露技术字段；匹配方式、适用用户／环境／项目和例外。不全库改名。阿昌的ac-xxx-xxx及ac-xxx-xxx（Beta）是已提供的个人约定，不能硬编码为所有用户默认值。xxx的段数、Beta匹配哪个字段应按实际技能名核对，不自行当任意含ac字符串均成立。

机器名／目录名保持宿主合法格式；显示名或本地档案可标（Beta）。记录稳定skill ID与安装instance ID，转正默认改变采用状态；确需改名时另核对引用和宿主限制。去掉Beta不自动证明通过测试，用户明确转正或既有授权条件满足才记录adopted。

规则匹配范围内明确例外优先于一般命名规则。两个明确例外相互冲突则待确认，不按最近时间偷偷裁决。用户说“这个不是我写的”保存对象例外，不自动修改整个前缀规则。用户明确修改规则时重算受影响分类，保留用途与保留决定，不自动操作安装项。

## 可选确定性辅助

scripts/classify.mjs从stdin接收JSON：{item,context,records}。context明确owner、environment、project；records是管理档案的规则记录。item可有name、display_name、title、folder、installation_state和facts。

facts每项为{type,basis,statement,environment?,evidence?}。basis仅user或observation参与判定；环境内置采用builtin_observed及用户builtin_confirmed两个事实；平台采用platform_installed／platform_recommended且须匹配环境；其他类型为official_publisher、external_acquisition、self_created、not_self_created、meta_role、candidate、adopted。official_publisher需observation及非空evidence；工具不联网认证证据，调用者必须核实，不能伪填字段使其通过。

活动用户规则的data形如{category:"self_created"或"candidate",match:{field:"display_name",mode:"suffix",value:"（Beta）"}}；glob仅*通配，exact与suffix按字面区分大小写。不要把ac-xxx-xxx直接当已确认glob，若需要严格段数或其他语义，由助手按用户明确规则判断并保存依据。规则helper只是明确命名约定的便利，不代替语义判断。

输出labels、adoption、pending及reasons；不写文件、不改变采用状态、不生成操作授权。单项明确adopted可作为候选标记的已确认例外；同时存在未解决的candidate与adopted用户事实返回conflict。分类结果应写回有关skill记录，links关联采用的规则，便于纠正时失效。

事实可带稳定id、status（省略表示active；superseded/withdrawn等不参与）及supersedes（被明确取代的事实ID数组）。只有实际用户更正才建立取代关系，不按时间猜。重复ID、悬空取代及环路拒绝。两个仍有效的self_created/not_self_created或builtin_confirmed/not_builtin事实冲突，返回pending；一般命名规则与明确非自建例外并存仍由单项例外优先。规则冲突先处理，不伪造用户确认。

重大更新使相关验证过期，不自动把已采用技能改回候选。精选可显示“外部获取，质量未据此验证”，避免名称造成误解。

1.8的candidate规则可用field:auto，或沿用已有明确marker，从实际原名/正式显示名/标题按已确认模式匹配，不使用中文辅助备注。内置在有当前环境依据时可展示，未人工复核不冒称用户确认。集中分类调整按classification-review.mjs保留自动基线与用户覆盖；恢复仅作用所选类别，用户官方标注不生成官方身份事实。

1.9新增not_candidate的对象级用户事实，明确取代旧候选事实后可覆盖命名规则，恢复unconfirmed；不自动adopted。未解决candidate/not_candidate并存为冲突，不猜最新。
