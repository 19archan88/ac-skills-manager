# 最小领域记录契约

按memory.md的共同外壳存储。1.1新增以下领域记录时data含contract:1及type；scripts/state.mjs调用domain.mjs校验。旧无contract记录仍可读，不表示已符合新契约，不批量伪填字段。契约校验字段一致性，不验证内容真伪或构成操作授权。

| type／kind | data中必要字段（均另含subject_id） |
| --- | --- |
| identity／skill | instance_id、location非空；previous_locations数组。可附来源、发布者、维护者、上游、创建方式、管理者、支持动作与未知项 |
| capability／skill | job、evidence_ref非空；inputs、outputs、boundaries、conditions数组。可附触发正反例、能力、领域与产物 |
| relationship／skill | target_id、relation、job、environment、source_version、target_version、evidence_ref、evidence_status非空。依据时间在共同basis.at，未知版本明确unknown |
| assessment／skill | job、version_ref、evidence_ref非空，verified_at为实际观察ISO时间；axes含trust/risk/health/quality/fit五项，各有status及summary |
| intent／decision | desired非空对象；authorization为none／explicit_request／standing_delegation；后两者另需authorization_basis与authorization_scope |
| action／operation | instance_id、management_unit、action、stage非空；before及results对象，destructive布尔；详见下文 |

所有subject_id都是技能稳定身份引用，不用名称充当唯一身份。首次创建可生成不依赖路径的随机ID；已存在身份继续沿用。迁移／改名先核实同一对象及管理单元，更新location并保留previous_locations，不能按新路径重新发ID；同名另一处是不同instance，内容相同也不自动合并。用户确认或可验证安装元数据支持身份关联，否则待确认。身份变化保存最小事件：时间、变化维度、依据；不无限保存旧个人信息，忘记请求按memory.md处理。

## 1.2扩展

不批量改旧记录。图节点和工作流的subject_id是自身稳定ID；其他类型引用被分析的技能/节点，未知归属反馈可用unattributed。扩展仍使用contract:1，旧宿主版本不支持新类型时不得写入，先更新管理器。

| type／kind | 必要data及语义 |
| --- | --- |
| graph_node／skill | subject_id、node_type、label、evidence_ref；类型job/capability/artifact/tool/service |
| workflow／skill | subject_id、job、inputs/outputs数组、steps、verification、fallback、evidence_ref、evidence_status；步骤字段见portfolio.md |
| usage／skill | subject_id、run_id、job、skill_version、participation、outcome、evidence_ref；按真实参与，不按文件读取推测 |
| recommendation／reminder | subject_id、job、action、priority、stage、rationale、benefit、costs/unknowns数组、verification、revisit、dedup_key、evidence_refs数组 |
| feedback／reminder | subject_id、run_id、signal、summary、attribution、reusable、evidence_ref |
| proposal／reminder | subject_id、job、target_type、change、applicability、stage、rationale、benefit、verification、revisit、dedup_key、evidence_refs、authorization |

recommendation/proposal状态迁移、授权和实现证据由reporting.md、feedback.md规定；stage为verified需result=passed及verification_ref，不能用空证据。建议接受、拒绝、暂缓、撤回的basis须user；自动线索不能填用户确认。implementation_ref、applied_location和授权字段只在实际实施后填写。脚本是字段/迁移检验，不证明用户确有授权或反馈归因正确。

关系新增same_category、same_scenario、covers、produces、accepts、serves_job、hands_off_to、parallel_with、managed_with；原关系兼容。relationship.environment必须与当前环境匹配；记录scope过滤后再用，版本不匹配转待复核。monitor_receipt是environment下有限的事件观察，不是用户满意度、技能业务使用日志或正式规则。

推荐一条identity对应一个安装实例，subject_id可跨实例相同。能力、关系、评估另建记录ID，通过links引用实际依据记录。links是管理记录依赖，不是Skill关系；relation表示的方向另在data中。独立用户意图不依赖某次推断，避免纠正分类连带使保留理由失效。

assessment的status可为unknown／supported／attention／failed／stale，不是评分；verified_at仅表示这次进行了观察记录，不意味着五轴均通过。可在每轴增加evidence_maturity、事实、判断、适用任务和缺口。来源身份状态也要区分核实、自述、推断或冲突。

action的stage为prepared／submitted／files_changed／host_confirmed／verified／unknown／failed。results的files、host、business均需取unverified／passed／failed／unknown／not_applicable。destructive=true时recovery必须含checked:true、location及scope，代表恢复点已实际核对；没有恢复点时先记reminder，不用假值绕过校验。verified需verification_required非空数组，仅列事先明确的files／host／business且均passed；报告只限这些阶段，不冒充全面验收。before之外可保存after、恢复冲突、错误及计划变化。

relationship支持depends_on、optional_depends_on、overlaps、complements、potential_conflict、derived_from、precedes、invokes、alternative_to、supersedes、requires_tool、requires_service、requires_runtime、requires_capability。根据真实证据选择，不能为填字段编关系。用户不需要看这些代码，输出解释其任务影响。

## 1.4解释一致性

- identity的subject_id标识技能，instance_id标识安装实例，management.unit标识可统一操作的对象。页面id只是安全呈现键；原始身份与record_id保留，不能拿呈现键执行文件操作。多实例版本有歧义时列未知，不悄悄选择第一处。
- identity可附presentation.label/note保存展示资料；旧alias可能是安装别名或联接路径，不当中文辅助名，也不被资料编辑覆盖。用户已保存展示资料优先于只补呈现的annotations。
- 可选外壳subject_refs表示“这个事件关联哪些记录”，links仍是“这个判断依赖哪些依据”。新usage/feedback/action用subject_refs关联对象；旧事件links兼容读取，更新对象不使事件pending。更正事件本身仍会使依赖它的结论复核。forget沿两种引用移除关联内容，用户清除请求不能被不可变历史之名阻止。
- 相同语义的重存或仅basis.at/updated_at刷新不触发失效。修改内容仍复核依赖结论；旧pending不能自动放行。
- relationship.evidence_status限定declared/static_supported/observed/inferred/reported/unknown/stale/withdrawn；后3种不作有效边。推断或转述依赖只进潜在影响，声明/静态支持/实际观察另附证据进入确认影响。可加source_instance_id/target_instance_id和conditions；多实例版本歧义须复核。
- usage新增实际occurred_at；旧记录没时间不追造。只按observed、明确发生时间、subject/instance/run/job去重统计。usage_coverage为environment记录，contract:1、subject_id、from/to、complete布尔、evidence_ref必需，且必须来自实际采集范围。覆盖不完整只报已记录次数，不当完整30天频率；不能只填complete:true制造依据。
- graph_node可用runtime/environment补充真实节点。工作流steps本身就是引用，影响查询不要求重复造边。

首次写入subject_refs后旧管理器可能拒绝外壳，不能降级写回；恢复旧Skill时同时选择其兼容的状态副本，保护升级后新记录。迁移核对历史来源，自动失效回执只支持恢复真实发生事件；不能据此恢复依赖旧版本的判断或覆盖用户拒绝/暂缓。

新建领域记录写入前应检查实际证据和用户原话；校验器通过不代表用户已批准。不符合最小条件时保存有限观察或待办，不能标成完整评估。state大小不足则说明限制、保留必要证据引用，绝不覆盖成空档案。

## 1.5环境与页面请求

environment_profile／environment：contract:1、subject_id、host.id/surface/version、observed_at、observations数组；每项有capability、status（supported/limited/unsupported/unknown）与evidence。它是观察，不包含开通授权，不当实际调用成功。scripts/environment.mjs使用共同修订写入与读回；同样观察不反复保存。

用户环境选择用decision保存data.category=environment_setup及host_id、surface、version、choice、选择依据；basis必须user。未知权限不补拒绝决定，程序探测不代用户选择。待办的用户报告完成保留报告性质，不造verification passed。页面请求schema2兼容读取schema1，related_records保存待办、关系或工作流的record_id与source_fingerprint；收件Agent核对当前范围、记录类型与数据指纹，不信任旧草稿。

1.6新增onboarding_settings／decision：contract:1、subject_id、settings_version:1、host_key、六项answers、preferences；basis必须user。settings-model.js验证所有选择，设置指纹核对有效规则及设置，旧页面不能覆盖新决定。仅本次答案不写档，环境观察不当用户授权。旧monitor_adapter仅供历史读取。

1.7新增settings_version:2，用户必答仅builtin/self/candidate三项，位置及环境自动准备；保留旧answers结构和版本1验证。自动准备不代表用户授予权限。默认页面导出请求changes.view=page、formats为非空四格式子集，targets包含全部技能；仅导出，不授予管理写入。

1.8：onboarding_settings支持settings_version:3，changed_keys为实际修改的self/candidate子集，category_changes为显式对象/类别/选择及指纹；未改未答不覆盖。identity.classification增加automatic_labels与user_overrides，个人归类与官方核实分离。旧回填记录仅保留历史，不启用接口。

1.9管理日志不再输出到页面，底层operation/decision继续保留。dissect请求changes含dependency:ac-paoding-skill、mode:flying、format:text，目标带真实location及快照；主对话明确改模式可按庖丁规则处理。配套包不是新安装身份或同管理单元，不重复计数。

1.10：推荐目录与已有身份分开；安装请求operation:install、targets:[]、changes.recommendation。已核实安装身份可附source_ref:{repository,path,ref,revision,evidence_ref}；未知来源不填，不能按名字补造。实际安装时间/状态依actions.md及动作证据保存，点击安装不写入成功或使用记录。
