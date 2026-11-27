"use client";
import { useState } from "react";
export default function Admin() {
  const [key, setKey] = useState(""),
    [data, setData] = useState<any>(),
    [json, setJson] = useState(""),
    [id, setId] = useState(""),
    [msg, setMsg] = useState("");
  async function call(body?: any) {
    const res = await fetch("/api/admin", {
      method: body ? "POST" : "GET",
      headers: { "x-poet-admin": key, "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : undefined,
    });
    const out = await res.json();
    if (!res.ok) throw Error(out.error);
    return out;
  }
  async function run(body?: any) {
    try {
      if (body) await call(body);
      setData(await call());
      setMsg(body ? "操作已完成" : "已连接");
    } catch (e) {
      setMsg((e as Error).message);
    }
  }
  return (
    <main className="admin">
      <a href="/">返回书房</a>
      <h1>馆藏管理</h1>
      <label>
        管理密钥
        <input
          type="password"
          value={key}
          onChange={(e) => setKey(e.target.value)}
        />
      </label>
      <button onClick={() => run()}>进入管理台</button>
      <p role="status">{msg}</p>
      {data && (
        <>
          <section className="panel">
            <h2>批量导入与纠错</h2>
            <label>
              作品 JSON 数组
              <textarea
                rows={6}
                value={json}
                onChange={(e) => setJson(e.target.value)}
              />
            </label>
            <button
              onClick={() => {
                try {
                  void run({ op: "stage", items: JSON.parse(json) });
                } catch {
                  setMsg("JSON 格式错误");
                }
              }}
            >
              预览并送审
            </button>
            <h3>待审馆藏</h3>
            {data.queue.map((r: any) => (
              <details key={r.id}>
                <summary>
                  {r.item.title} · {r.item.author}
                </summary>
                <pre>{JSON.stringify(r.item, null, 2)}</pre>
                <div className="actions">
                  <button onClick={() => run({ op: "approve", id: r.id })}>
                    审核通过
                  </button>
                  <button onClick={() => run({ op: "reject", id: r.id })}>
                    驳回
                  </button>
                  <button
                    onClick={() => setJson(JSON.stringify([r.item], null, 2))}
                  >
                    编辑内容
                  </button>
                </div>
              </details>
            ))}
            <label>
              下架作品 ID
              <input value={id} onChange={(e) => setId(e.target.value)} />
            </label>
            <button onClick={() => run({ op: "withdraw", id })}>
              下架馆藏
            </button>
          </section>
          <section>
            <h2>近七日运行记录</h2>
            <table>
              <thead>
                <tr>
                  {[
                    "事件",
                    "次数",
                    "平均耗时 ms",
                    "输入 / 输出 tokens",
                    "估算费用",
                  ].map((s) => (
                    <th key={s}>{s}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.metrics.map((m: any) => (
                  <tr key={m.kind}>
                    <td>{m.kind}</td>
                    <td>{m.n}</td>
                    <td>{m.ms}</td>
                    <td>
                      {m.input} / {m.output}
                    </td>
                    <td>{m.cost ?? "未设置单价"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </>
      )}
    </main>
  );
}
