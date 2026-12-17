import { useState, useEffect, useMemo } from "react";
import {
  BaseEdge,
  EdgeProps,
  ReactFlow,
  Controls,
  MiniMap,
  Background,
  Handle,
  Position,
  MarkerType,
  ReactFlowProvider,
  useReactFlow,
  useNodesState,
  Node,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { graphlib, layout } from "@dagrejs/dagre";
import { blank, Staff } from "../../../api/src/services/desk";
import { Tools, Avatar, Photo, Modal, money } from "./DeskUi";
import { Maximize2, Minimize2, Network, Plus } from "lucide-react";
function Box({ data: { p } }: { data: { p: Staff } }) {
  return (
    <div
      style={{
        borderLeft: "6px solid " + p.tint,
        background: "color-mix(in srgb," + p.tint + " 8%,var(--bg-surface))",
      }}
      className={"orgbox " + p.kind}
    >
      <Handle type="target" position={Position.Top} />
      {p.kind === "group" ? <Network /> : <Avatar p={p} />}
      <div>
        <strong>{p.name}</strong>
        <small>{p.title || p.department}</small>
        {p.phone && <small>{p.phone}</small>}
      </div>
      <Handle type="source" position={Position.Bottom} />
    </div>
  );
}
function ReportingEdge({
  sourceX: sx,
  sourceY: sy,
  targetX: tx,
  targetY: ty,
  markerEnd,
  style,
}: EdgeProps) {
  return (
    <BaseEdge
      path={[
        "M",
        sx,
        sy,
        "v",
        12,
        "H",
        tx - 140,
        "V",
        ty - 10,
        "H",
        tx,
        "V",
        ty,
      ].join(" ")}
      markerEnd={markerEnd}
      style={style}
    />
  );
}
const edgeTypes = { reporting: ReportingEdge };
const nodeTypes = { box: Box };
const groups = ["brand", "department", "category", "parent", "title"] as const;
export function Hierarchy(props: Tools) {
  return (
    <ReactFlowProvider>
      <Org {...props} />
    </ReactFlowProvider>
  );
}
function Org({ d, send, assign }: Tools) {
  const people = d.people,
    full = d.workspace.full;
  const [id, select] = useState(people[0]?.id),
    [edit, set] = useState<Staff>(),
    [list, toggle] = useState(false),
    [big, expand] = useState(false),
    [query, search] = useState(""),
    [group, by] = useState<(typeof groups)[number]>("department");
  const [folded, fold] = useState<string[]>([]);
  const visible = useMemo(() => {
    const index = new Map(people.map((x) => [x.id, x]));
    return people.filter((x) => {
      let key = x.parent;
      while (key) {
        if (folded.includes(key)) return false;
        key = index.get(key)?.parent || "";
      }
      return true;
    });
  }, [people, folded]);
  const p = people.find((x) => x.id === id),
    parent = people.find((x) => x.id === p?.parent);
  const flow = useReactFlow();
  const [nodes, setNodes, onNodesChange] = useNodesState<Node<{ p: Staff }>>(
    [],
  );
  useEffect(
    () =>
      setNodes(
        visible.map((p) => ({
          id: p.id,
          type: "box",
          position: { x: p.x, y: p.y },
          data: { p },
          className: p.id === id ? "highlight" : "",
        })),
      ),
    [visible, id],
  );
  const edges = useMemo(
    () =>
      visible
        .filter((x) => visible.some((y) => y.id === x.parent))
        .map((x) => ({
          id: "edge" + x.id,
          source: x.parent,
          target: x.id,
          type: people.some(
            (y) =>
              y.parent === x.parent && y.y < x.y && Math.abs(y.x - x.x) < 60,
          )
            ? "reporting"
            : "smoothstep",
          style: { stroke: "#8294bc", strokeWidth: 2 },
          markerEnd: { type: MarkerType.ArrowClosed, color: "#8294bc" },
        })),
    [visible],
  );
  function focus(x: Staff) {
    fold([]);
    select(x.id);
    if (list && innerWidth < 960)
      document
        .querySelector(".directory")
        ?.closest(".split")
        ?.lastElementChild?.scrollIntoView({ block: "center" });
    if (!list) flow.setCenter(x.x + 115, x.y + 40, { zoom: 1, duration: 300 });
  }
  function nextPosition(
    parent: Staff | undefined,
    all: Staff[],
    count: number,
  ) {
    let x = (parent?.x || 0) + count * 265,
      y = parent ? parent.y + 135 : 0;
    while (all.some((n) => Math.abs(n.x - x) < 245 && Math.abs(n.y - y) < 95))
      x += 265;
    return { x, y };
  }
  function add(kind: Staff["kind"]) {
    const count = people.filter((x) => x.parent === (p?.id || "")).length;
    set({
      ...blank(kind),
      parent: p?.id || "",
      brand: p?.brand || d.workspace.name,
      department: p?.kind === "group" ? p.name : p?.department || "",
      ...nextPosition(p, people, count),
    });
  }
  async function arrange() {
    const g = new graphlib.Graph()
      .setGraph({ ranksep: 64, nodesep: 36 })
      .setDefaultEdgeLabel(() => ({}));
    people.forEach((x) => g.setNode(x.id, { width: 230, height: 88 }));
    edges.forEach((e) => g.setEdge(e.source, e.target));
    layout(g);
    if (
      await send({
        kind: "move",
        points: people.map(({ id }) => ({
          id,
          x: g.node(id).x - 115,
          y: g.node(id).y - 44,
        })),
      })
    )
      setTimeout(() => flow.fitView({ duration: 300 }), 100);
  }
  const results = people.filter((x) =>
    [x.name, x.department, x.phone, x.brand, x.category, x.title]
      .join(" ")
      .toLowerCase()
      .includes(query.toLowerCase()),
  );
  const label = (x: Staff) =>
    group === "parent"
      ? people.find((y) => y.id === x.parent)?.name || "Top level"
      : x[group] || "Unassigned";
  const patch = (v: Partial<Staff>) => set((old) => old && { ...old, ...v });
  return (
    <div className={big ? "wide stack" : "stack"}>
      <div className="cluster wrap">
        <button
          className={!list ? "primary" : "control"}
          onClick={() => toggle(false)}
        >
          Map
        </button>
        <button
          className={list ? "primary" : "control"}
          onClick={() => toggle(true)}
        >
          List
        </button>
        <input
          placeholder="Search staff or teams"
          value={query}
          onChange={(e) => search(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && results[0]) focus(results[0]);
          }}
        />
        {list ? (
          <select
            aria-label="Group by"
            value={group}
            onChange={(e) => by(e.target.value as typeof group)}
          >
            {groups.map((k) => (
              <option key={k} value={k}>
                By {k === "parent" ? "manager" : k}
              </option>
            ))}
          </select>
        ) : (
          <>
            {full && (
              <button className="control" onClick={arrange}>
                Auto layout
              </button>
            )}
            <button
              aria-label="Expand map"
              className="control"
              onClick={() => expand(!big)}
            >
              {big ? <Minimize2 size={17} /> : <Maximize2 size={17} />}
            </button>
          </>
        )}
        {full && (
          <>
            <button className="control" onClick={() => add("group")}>
              <Plus size={16} />
              Add box
            </button>
            <button className="primary" onClick={() => add("person")}>
              Add person
            </button>
          </>
        )}
      </div>
      {query && !list && (
        <div className="cluster wrap">
          {results.slice(0, 10).map((x) => (
            <button key={x.id} className="control" onClick={() => focus(x)}>
              {x.name}
            </button>
          ))}
          {!results.length && "No matches"}
        </div>
      )}
      <div className="split">
        <section className="sheet">
          {list ? (
            <div className="directory">
              {[...new Set(results.map(label))].sort().map((k) => (
                <div key={k}>
                  <h2>{k}</h2>
                  {results
                    .filter((x) => label(x) === k)
                    .map((x) => (
                      <button
                        key={x.id}
                        style={{ borderLeft: "4px solid " + x.tint }}
                        className="line w-full text-left"
                        onClick={() => focus(x)}
                      >
                        <Avatar p={x} />
                        <div>
                          {x.name}
                          <small>
                            {x.title} · {x.brand}
                          </small>
                        </div>
                        <span className="ml-auto">{x.phone}</span>
                      </button>
                    ))}
                </div>
              ))}
            </div>
          ) : (
            <>
              <div className="chart">
                <ReactFlow
                  nodes={nodes}
                  edges={edges}
                  edgeTypes={edgeTypes}
                  nodeTypes={nodeTypes}
                  onNodesChange={onNodesChange}
                  onNodeClick={(_, n) => select(n.id)}
                  onPaneClick={() => select("")}
                  nodesDraggable={full}
                  nodesConnectable={full}
                  deleteKeyCode={null}
                  minZoom={0.01}
                  maxZoom={5}
                  defaultViewport={{
                    x: 15,
                    y: 30,
                    zoom: Math.min(0.72, (window.innerWidth - 70) / 1180),
                  }}
                  onNodeDragStop={(_, n, all) =>
                    void send({
                      kind: "move",
                      points: (all?.length ? all : [n]).map((x) => ({
                        id: x.id,
                        ...x.position,
                      })),
                    }).then((ok) => {
                      if (!ok)
                        setNodes((old) =>
                          old.map((v) => ({
                            ...v,
                            position: { x: v.data.p.x, y: v.data.p.y },
                          })),
                        );
                    })
                  }
                  onConnect={({ source, target }) => {
                    const x = people.find((p) => p.id === target);
                    if (x)
                      void send({
                        kind: "save",
                        node: { ...x, parent: source },
                      });
                  }}
                >
                  <Background gap={20} color="#9aaad077" />
                  <Controls showInteractive={false} />
                  <MiniMap
                    pannable
                    zoomable
                    nodeColor={(n) => (n.id === id ? "#335dec" : "#a6b6de")}
                  />
                </ReactFlow>
              </div>
              <p className="p-3 text-secondary">
                Scroll or pinch to zoom. Drag the background to move.
                {full &&
                  " Connect a lower dot to an upper dot to change who reports to whom. Click empty space to add a root."}
              </p>
            </>
          )}
        </section>
        <div className="sheet pad stack">
          {p ? (
            <>
              <Avatar p={p} />
              <h2>{p.name}</h2>
              <p>
                {p.title} · {p.brand}
              </p>
              <p>
                {p.category} · {p.department}
              </p>
              <a href={"tel:" + p.phone}>{p.phone}</a>
              <a href={"mailto:" + p.email}>{p.email}</a>
              {people.some((x) => x.parent === p.id) && (
                <button
                  className="control"
                  onClick={() =>
                    fold(
                      folded.includes(p.id)
                        ? folded.filter((k) => k !== p.id)
                        : [...folded, p.id],
                    )
                  }
                >
                  {folded.includes(p.id) ? "Expand team" : "Collapse team"}
                </button>
              )}
              {parent && (
                <button className="ink" onClick={() => focus(parent)}>
                  Reports to {parent.name}
                </button>
              )}
              {p.kind === "person" && (
                <>
                  <p>
                    {p.start} – {p.end} IST{" "}
                    {full && " · " + money(p.pay) + "/mo"}
                  </p>
                  {d.workspace.manage && (
                    <button className="primary" onClick={() => assign(p.id)}>
                      Assign job
                    </button>
                  )}
                </>
              )}
              {full && (
                <>
                  <button className="control" onClick={() => set(p)}>
                    Edit {p.kind === "person" ? "profile" : "box"}
                  </button>
                  {parent && (
                    <button
                      onClick={() =>
                        send({ kind: "save", node: { ...p, parent: "" } })
                      }
                    >
                      Disconnect from parent
                    </button>
                  )}
                  <button
                    className="text-red-500"
                    onClick={() =>
                      confirm("Remove " + p.name + "?") &&
                      send({ kind: "remove", person: p.id })
                    }
                  >
                    Remove
                  </button>
                </>
              )}
              <h2>Direct reports</h2>
              {people
                .filter((x) => x.parent === p.id)
                .map((x) => (
                  <button
                    key={x.id}
                    className="cluster"
                    onClick={() => focus(x)}
                  >
                    <Avatar p={x} />
                    {x.name}
                  </button>
                ))}
            </>
          ) : (
            <p>Select a person or team to see their details.</p>
          )}
        </div>
      </div>
      {edit && (
        <Modal
          title={edit.kind === "group" ? "Team or category" : "Staff profile"}
          close={() => set(undefined)}
        >
          <form
            className="stack"
            onSubmit={async (e) => {
              e.preventDefault();
              if (
                await send({
                  kind: "save",
                  node: edit,
                  apply: new FormData(e.currentTarget).has("apply"),
                })
              ) {
                set(undefined);
                focus(edit);
              }
            }}
          >
            <div className="cluster wrap">
              Color
              {[
                "#d44752",
                "#3262da",
                "#07866d",
                "#d17b11",
                "#794bc2",
                "#088baf",
              ].map((color) => (
                <button
                  type="button"
                  aria-label={"Use " + color}
                  key={color}
                  className="swatch"
                  style={{ background: color }}
                  aria-pressed={edit.color === color}
                  onClick={() => patch({ color })}
                />
              ))}
              <input
                aria-label="Custom color"
                type="color"
                value={edit.color || edit.tint || "#50658f"}
                onChange={(e) => patch({ color: e.target.value })}
              />
              <button
                type="button"
                className="ink"
                onClick={() => patch({ color: "" })}
              >
                {edit.color ? "Inherit color" : "Inherited"}
              </button>
            </div>
            <label>
              <input type="checkbox" name="apply" /> Reset all descendants to
              inherit this color
            </label>
            <div className="pair">
              {(
                [
                  "name",
                  "title",
                  "brand",
                  "department",
                  "category",
                  "phone",
                  "email",
                  "account",
                ] as const
              ).map((k) =>
                edit.kind === "group" && k === "account" ? null : (
                  <label key={k}>
                    {k === "account" ? "Login user ID" : k}
                    <input
                      list={k === "brand" ? "brandNames" : undefined}
                      required={k === "name"}
                      value={edit[k]}
                      onChange={(e) => patch({ [k]: e.target.value })}
                    />
                  </label>
                ),
              )}
            </div>
            <label>
              <datalist id="brandNames">
                {d.brands?.map((b) => (
                  <option key={b}>{b}</option>
                ))}
              </datalist>
              Reports to
              <select
                value={edit.parent}
                onChange={(e) => patch({ parent: e.target.value })}
              >
                <option value="">Top level</option>
                {people
                  .filter((x) => x.id !== edit.id)
                  .map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.name} · {x.department}
                    </option>
                  ))}
              </select>
            </label>
            {edit.kind === "person" && (
              <>
                <label>
                  Photo
                  <Photo set={(photo) => patch({ photo })} />
                </label>
                {edit.photo && (
                  <button type="button" onClick={() => patch({ photo: "" })}>
                    Remove photo
                  </button>
                )}
                <label>
                  Monthly pay (₹)
                  <input
                    type="number"
                    min="0"
                    value={edit.pay}
                    onChange={(e) => patch({ pay: +e.target.value })}
                  />
                </label>
                <div className="pair">
                  {(["start", "end"] as const).map((k) => (
                    <label key={k}>
                      {k}
                      <input
                        type="time"
                        value={edit[k]}
                        onChange={(e) => patch({ [k]: e.target.value })}
                      />
                    </label>
                  ))}
                </div>
                <div className="cluster wrap">
                  {"Sun Mon Tue Wed Thu Fri Sat".split(" ").map((s, i) => (
                    <label key={s}>
                      <input
                        type="checkbox"
                        checked={edit.days.includes(i)}
                        onChange={(e) =>
                          patch({
                            days: e.target.checked
                              ? [...edit.days, i]
                              : edit.days.filter((n) => n !== i),
                          })
                        }
                      />
                      {s}
                    </label>
                  ))}
                </div>
              </>
            )}
            <button className="primary">Save changes</button>
          </form>
        </Modal>
      )}
    </div>
  );
}
