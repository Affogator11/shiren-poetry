"use client";
import { useEffect, useRef, useState } from "react";
import { get, set, setMany, del } from "idb-keyval";
import { emptyShelf } from "./types";
import type { Shelf } from "./types";
import { mergeShelf } from "./merge";
export async function api(path: string, body?: unknown) {
  const res = await fetch("/api/" + path, {
    method: body === undefined ? "GET" : "POST",
    cache: "no-store",
    ...(body === undefined
      ? {}
      : {
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }),
  });
  const out = await res.json();
  if (!res.ok && !out.conflict) throw Error(out.error || "请求未完成");
  return out;
}
type Model = {
  id: string | null;
  name: string;
  shelf: Shelf;
  base: Shelf;
  rev: number;
};
const blank = (): Model => ({
  id: null,
  name: "",
  shelf: emptyShelf(),
  base: emptyShelf(),
  rev: 0,
});
export function useShelf() {
  const [model, setModel] = useState<Model>(blank),
    ref = useRef(model),
    busy = useRef(false),
    ready = useRef(false);
  const [status, setStatus] = useState("正在打开文集"),
    [loaded, setLoaded] = useState(false);
  function commit(m: Model) {
    ref.current = m;
    setModel(m);
    void set("library:" + (m.id || "guest"), m).catch(() =>
      setStatus("设备存储失败，请导出备份"),
    );
  }
  function change(fn: (s: Shelf) => Shelf) {
    if (!ready.current) return;
    commit({ ...ref.current, shelf: fn(ref.current.shelf) });
    setStatus(ref.current.id ? "待同步" : "保存在此设备");
  }
  async function sync() {
    const m = ref.current;
    if (!ready.current || busy.current || !m.id) return;
    busy.current = true;
    try {
      const dirty = JSON.stringify(m.shelf) !== JSON.stringify(m.base);
      const result = dirty
        ? await api("sync", { owner: m.id, rev: m.rev, shelf: m.shelf })
        : await api("session");
      if (ref.current.id !== m.id) return;
      if (!dirty && result.id !== m.id) {
        setStatus("请重新登录以同步");
        return;
      }
      if (result.conflict || (!dirty && result.rev !== m.rev)) {
        const s = mergeShelf(m.base, ref.current.shelf, result.shelf);
        commit({
          ...ref.current,
          shelf: s,
          rev: result.rev,
          base: result.shelf,
        });
        setStatus("已合并设备修改");
      } else if (dirty) {
        commit({ ...ref.current, base: m.shelf, rev: result.rev });
        setStatus("已同步");
      } else setStatus("已同步");
    } catch {
      setStatus("已存本机 · 待同步");
    } finally {
      busy.current = false;
    }
  }
  useEffect(() => {
    let live = true;
    (async () => {
      const id = await get<string>("active-user");
      let m: Model = (await get("library:" + (id || "guest"))) || blank();
      try {
        const u = await api("session");
        if (u.id && u.id !== m.id) {
          m = (await get("library:" + u.id)) || { ...u, base: u.shelf };
        } else if (!u.id && m.id) setStatus("登录已过期 · 已存本机");
      } catch {}
      if (!live) return;
      commit(m);
      ready.current = true;
      setLoaded(true);
      setStatus(m.id ? "已存本机" : "保存在此设备");
      void sync();
    })().catch(() => {
      if (live) setStatus("无法打开设备存储");
    });
    const timer = setInterval(sync, 4000);
    window.addEventListener("online", sync);
    window.addEventListener("focus", sync);
    return () => {
      live = false;
      clearInterval(timer);
      window.removeEventListener("online", sync);
      window.removeEventListener("focus", sync);
    };
  }, []);
  async function login(name: string, password: string, register: boolean) {
    const u = await api(register ? "register" : "login", { name, password });
    const saved = await get<Model>("library:" + u.id);
    const active = ref.current;
    let s = saved ? mergeShelf(saved.base, saved.shelf, u.shelf) : u.shelf;
    if (!active.id) {
      s = mergeShelf(emptyShelf(), active.shelf, s);
    }
    const m = { id: u.id, name: u.name, rev: u.rev, base: u.shelf, shelf: s };
    const records: [IDBValidKey, unknown][] = [
      ["library:" + u.id, m],
      ["active-user", u.id],
    ];
    if (!active.id) records.push(["library:guest", blank()]);
    await setMany(records);
    commit(m);
    await sync();
  }
  async function logout(remove = false) {
    if (!remove) {
      await sync();
      if (
        JSON.stringify(ref.current.shelf) !== JSON.stringify(ref.current.base)
      )
        throw Error("文集仍有待同步修改，请联网后退出。");
      await api("logout", {});
    }
    const old = ref.current.id;
    await del("active-user");
    if (old) await del("library:" + old);
    commit((await get("library:guest")) || blank());
    setStatus("保存在此设备");
  }
  return { model, change, status, loaded, login, logout, sync };
}
