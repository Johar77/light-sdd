# 当前规则同步

只纳入已确认且已验证的变化。预览以目标模块名和规则增量为输入，例如 {"module":"refund","rules":{"REFUND-01":"允许多次部分退款","REFUND-02":null}}。null 明确删除，新增 ID 不复用历史含义。使用[脚本](../scripts/check.mjs) sync-preview，核对 changes、引用和人工文字。首行必须为 # 加空格和模块名。含围栏示例的文档交人工审阅。格式见[模块样例](../templates/MODULE.md)。

带 SPEC 的变更优先使用 batch-preview，输入 change、最新 baseHash 和 patches 数组，每项使用上面的 module 与 rules。核对所有差异后，有授权时附带 revision 调用 batch-apply。脚本先写同步计划，再逐模块核验。中断后 inspect 查看 batch.completed、remaining、conflicts，修复锁或环境后以 change 和最新 baseHash 调用 batch-resume。已完成项自动跳过。存在并发修改、旧证据或计划失效时需重新验收并预览，重做预览须包括原模块。无冲突且验收通过才会写入 done。

独立维护单个模块时，有写入授权才用原输入加返回的 baseHash、nextHash 调用 sync-apply。一次一个模块，保存返回的 currentHash。发生冲突保留现场，重新读取和预览。语义冲突交负责人决定。失败时列明已写与待写模块，未知锁不清除。同步完成复读差异并重新判定验收。
