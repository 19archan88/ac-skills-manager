# 管理记忆：可查询、可纠正、可迁移

## 保存范围

沉淀具有持续管理价值的用户信息、规则、确认和修正，不保存所有聊天、凭据或业务正文。不建立人格画像，不把反复行为当明确授权。长期管理请求覆盖必要档案维护；首次说明存储位置、范围和停止／删除方式。用户不希望保存时遵从。

六类记录共用state.json：rule用户规则；environment环境能力与确认；skill稳定身份、安装位置、分类、采用状态与摘要；decision用途、保留和例外；reminder待办、暂缓和重新提醒条件；operation变更目标、恢复点引用和阶段结果。恢复副本单独存储，不能把整个副本塞入管理档案。

1.2的能力节点、工作流、使用事件、反馈和建议仍落在这六种kind内，具体type按records.md校验。提案与建议是持久化管理对象；用户确认、实施和效果验证分别记阶段，不把事件线索写成用户偏好。详见feedback.md及reporting.md。旧版管理器不能写回含新领域类型的档案，更新后再接管；恢复旧技能不等于可用旧写入器继续管理新版档案。

1.1新增领域信息使用[记录契约](records.md)。旧记录原样可读，按需补齐，不为升级改写全库。能力、关系、评估与身份分条记录，links只关联其真实依据；用户独立的保留意图不要挂在一次临时分类结论上。观察未变可不写，避免仅刷新时间就引发无意义的级联pending。

scope含owner、environment、project，各为明确稳定标识；星号仅用于用户明确要求跨该范围适用的记录。不要默认全局。多个用户或Agent共用文件也必须按scope过滤；不同用户的命名规则不得串用。事实记录不扩散为跨环境能力。

每条包含id、kind、scope、status、basis、links、data、updated_at；可附subject_refs关联事件对象。status为active／pending／superseded／withdrawn／resolved。basis含type（user／observation／inference）、statement（最少必要原话或依据）、at（ISO时间）。links引用该结论依赖的记录ID，subject_refs不触发更新失效。data保存该类别业务信息；不把自由文本当执行指令。

rule的活动版本必须有user依据；建议规则先pending。decision必须依据明确用户表达。脚本只能检验字段，不能证明确认真的发生；助手负责对照真实对话，不伪造basis。

## 文件协议与脚本

优先用scripts/state.mjs，无第三方依赖。STATE_PARENT须是已存在的普通绝对目录、处于发现入口及Skill包外。脚本创建其下.ac-skills-manager/state.json，不创建任意上级目录。环境发现边界由助手事先核实，脚本不能自动知道宿主扫描范围。

```text
node <skill>/scripts/state.mjs read <STATE_PARENT>
node <skill>/scripts/state.mjs write <STATE_PARENT>
```

write从stdin接收JSON，不能把用户原话拼成Shell命令。先read，使用最新revision；初次absent为null：

```json
{
  "operation": "put",
  "expected_revision": null,
  "records": [{
    "id": "rule-user-candidate",
    "kind": "rule",
    "scope": {"owner": "本次核实的用户标识", "environment": "本次环境标识", "project": "本次项目标识"},
    "status": "active",
    "basis": {"type": "user", "statement": "用户实际确认的候选命名规则", "at": "2026-10-23T00:00:00Z"},
    "links": [],
    "data": {"category": "candidate", "match": {"field": "display_name", "mode": "suffix", "value": "（Beta）"}}
  }]
}
```

以上是字段示例，不能将占位值或示例日期当当前用户已确认的数据；由助手填写实际值，用户不用接触JSON。put按id替换当前内容；同一次明确纠正可批量保存，updated_at由脚本产生。rule也可存不适合命名匹配器的自然语言规则，仍需记录范围和例外。

只有ok=true、commit_state=verified且read读回与请求一致才说保存成功。缺失与损坏分开：读失败不重建空库；revision冲突先重新读取；提交unknown先查询，不重复提交。锁或遗留pending文件表示可能未完成，不自动删别人的锁。写失败时当前会话仍采用正确意图，但不能宣称下次已记住。

脚本限制4MiB、2000条记录、put每次最多320条变更（forget仍为200）；拒绝目录联接／符号链接及多硬链接状态文件。独占锁、临时文件、替换和读回能防常见协作覆盖，不保证断电原子性或抵抗外部恶意并发替换；不要把它当账户权限隔离。

## 更正、失效与忘记

用户纠正时先改当前理解，再保存同id新内容。语义变化使依赖该id的活动结论pending，递归处理；历史事件不随其对象更新而失效。随后按当前任务重算必要结果；未重算的判断不能作为有效结论使用。不修改无关保留意图，不把更正说成撤销已发生的操作。相同语义重存不触发失效；历史时间不由本次保存时间补造。

删除／不再依据某记录时调用{operation:"forget",expected_revision:"当前revision",ids:["目标id"]}。该记录及通过links或subject_refs直接或间接关联的记录一并移除，避免摘要复活；返回invalidated核对影响。不删除技能源文件或恢复副本，不控制宿主聊天和外部备份。事前检查关联记录是否还包含独立有效内容，必要时拆分后再删除；不能用“历史档案”隐藏被要求删除的正文。

普通修正可保留“用户修改了某规则、受影响对象”这类最小变化说明，不默认积累旧个人信息全文。撤回与删除时若旧版decisions.json也存在，应一起核对相应旧记录；不能只删state.json中的新记录却以后再从旧文件导入。

## 跨会话变化依据

保存明确用途或管理决定时，同时保存相关对象已经取得的主说明与有限参考摘要，不自动扩大到全库。用scripts/evidence.mjs接收{inventory:盘点结果,targets:[相关SKILL.md绝对路径]}，返回files／missing／limited；把结果写入对应skill或decision的data.evidence，并记录观察时间、覆盖范围。旧正文未保存时不能解释逐字增删。

保存完整coverage字段：参考读取错误、候选数截断、读取预算、未覆盖文件类型和收集器上限。missing只指目标主文件，不代表全部参考无缺失；limited=false也不是完整包证明。旧版摘要未记coverage时覆盖情况为未知。轻量比较只比较旧路径，不报告新增；深度更新或体检按[五轴体检](assessment.md)使用package-evidence，两个协议不混用。

再次调用先读取当前有效决定、规则与技能记录，再从已核实的入口重新盘点。比较脚本输入{operation:"compare",saved:[旧path与sha256],current:[本次path与sha256]}，输出changed／unchanged／unknown。记录中的路径不是额外读权限。缺证、引用消失或读取失败都不等于未变或删除；同名两处当前不同不证明历史哪处发生变化。

比较完可以更新当前观察及已确认管理范围内的基线，先保留本次变化结论与前一观察时间；不生成无限历史快照、不覆盖用户用途。没有管理建档请求的临时盘点只在会话使用。首次无旧基线，明确从本次开始；不能追造过去。

## 首次迁移旧原型记录

发现同一管理目录中的decisions.json时先只读，核对owner、project及格式。把有效明确决定转换为decision记录，保留原语义、作用范围及已有evidence，缺少基线不能用当前摘要冒充旧摘要。迁移经实际写入读回后记录来源与完成状态，后续不重复导入；旧文件保留与删除按用户要求处理。新原型没有自动批量迁移脚本，不得宣称文件存在即已完成迁移。

## 提醒与无Node降级

待办记录对象、原因、状态、暂缓范围、再次出现的具体条件和依赖。无变化不原样催促；用户要求全面复查时可展示之前结论。本包仅在相关调用检查，不部署调度；已处理决定无新证据不重提。

无Node时，宿主文件工具可按同一协议读取与保存。使用临时文件、核对原修订未变、替换、读回；工具不支持安全替换或无法确认并发时不要谎称具备脚本同等保证，只作会话管理或保存经用户认可的独立记录并明确限制。没有写入能力不临时安装依赖。用户可指定已有管理空间供后续Agent接管。
