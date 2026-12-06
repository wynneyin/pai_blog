<script setup>
import * as d3 from "d3";
import { onMounted, onUnmounted, ref, watch } from "vue";
import api from "../api/client";
import { useTheme } from "../composables/useTheme";

const props = defineProps({
  currentSlug: { type: String, required: true }
});

const emit = defineEmits(["navigate"]);
const { isDark } = useTheme();

const container = ref(null);
const loading = ref(true);
const graphData = ref(null);
let simulation = null;
let resizeObserver = null;
let svgSelection = null;
let zoomBehavior = null;

async function fetchGraph() {
  try {
    const res = await api.get("/graph");
    graphData.value = res.data;
  } catch {
    graphData.value = null;
  } finally {
    loading.value = false;
  }
}

function palette() {
  if (isDark.value) {
    return {
      wikiStroke: "#9b87f5",
      tagStroke: "#475569",
      arrow: "#94a3b8",
      currentFill: "#9b87f5",
      currentStroke: "#ddd6fe",
      tagFill: "#f472b6",
      tagRing: "rgba(244, 114, 182, 0.35)",
      articleFill: "#38bdf8",
      articleRing: "#93c5fd",
      currentText: "#f5f3ff",
      otherText: "#cbd5e1"
    };
  }
  return {
    wikiStroke: "#6348c7",
    tagStroke: "#94a3b8",
    arrow: "#64748b",
    currentFill: "#523aab",
    currentStroke: "#c4b5fd",
    tagFill: "#d6458b",
    tagRing: "#fbcfe8",
    articleFill: "#2563eb",
    articleRing: "#bfdbfe",
    currentText: "#23194f",
    otherText: "#475569"
  };
}

function resetZoom() {
  if (!svgSelection || !zoomBehavior) return;
  svgSelection
    .transition()
    .duration(260)
    .call(zoomBehavior.transform, d3.zoomIdentity);
}

function buildGraph(data) {
  if (!container.value || !data) return;

  simulation?.stop();
  const el = container.value;
  d3.select(el).selectAll("*").remove();

  const W = el.clientWidth || 240;
  const H = el.clientHeight || 250;
  const colors = palette();

  const svg = d3
    .select(el)
    .append("svg")
    .attr("width", W)
    .attr("height", H)
    .style("background", "transparent");

  svgSelection = svg;

  const g = svg.append("g");
  zoomBehavior = d3
    .zoom()
    .scaleExtent([0.4, 2.8])
    .on("zoom", (e) => g.attr("transform", e.transform));

  svg.call(zoomBehavior);

  const current = props.currentSlug;
  const neighborSlugs = new Set([current]);
  data.links.forEach((l) => {
    if (l.source === current || l.target === current) {
      neighborSlugs.add(l.source);
      neighborSlugs.add(l.target);
    }
  });

  const nodes = data.nodes
    .filter((n) => neighborSlugs.has(n.id))
    .map((n) => ({ ...n }));
  const nodeIds = new Set(nodes.map((n) => n.id));
  const links = data.links
    .filter((l) => nodeIds.has(l.source) && nodeIds.has(l.target))
    .map((l) => ({ ...l }));

  if (!nodes.length) return;

  const adjacency = new Map();
  nodes.forEach((n) => adjacency.set(n.id, new Set([n.id])));
  links.forEach((l) => {
    adjacency.get(l.source)?.add(l.target);
    adjacency.get(l.target)?.add(l.source);
  });

  svg
    .append("defs")
    .append("marker")
    .attr("id", "kg-arrow")
    .attr("viewBox", "0 -4 8 8")
    .attr("refX", 15)
    .attr("refY", 0)
    .attr("markerWidth", 6)
    .attr("markerHeight", 6)
    .attr("orient", "auto")
    .append("path")
    .attr("d", "M0,-4L8,0L0,4")
    .attr("fill", colors.arrow);

  simulation = d3
    .forceSimulation(nodes)
    .force(
      "link",
      d3
        .forceLink(links)
        .id((d) => d.id)
        .distance((l) => (l.type === "wikilink" ? 76 : 52))
    )
    .force("charge", d3.forceManyBody().strength(-135))
    .force("center", d3.forceCenter(W / 2, H / 2))
    .force("collision", d3.forceCollide(20));

  const link = g
    .append("g")
    .selectAll("line")
    .data(links)
    .join("line")
    .attr("stroke", (d) =>
      d.type === "wikilink" ? colors.wikiStroke : colors.tagStroke
    )
    .attr("stroke-width", (d) => (d.type === "wikilink" ? 1.7 : 1.15))
    .attr("stroke-dasharray", (d) => (d.type === "tag" ? "3,3" : null))
    .attr("marker-end", (d) =>
      d.type === "wikilink" ? "url(#kg-arrow)" : null
    )
    .attr("opacity", 0.68);

  const node = g
    .append("g")
    .selectAll("g")
    .data(nodes)
    .join("g")
    .attr("cursor", (d) =>
      d.type === "article" && d.id !== current ? "pointer" : "grab"
    )
    .call(
      d3
        .drag()
        .on("start", (e, d) => {
          if (!e.active) simulation.alphaTarget(0.3).restart();
          d.fx = d.x;
          d.fy = d.y;
        })
        .on("drag", (e, d) => {
          d.fx = e.x;
          d.fy = e.y;
        })
        .on("end", (e, d) => {
          if (!e.active) simulation.alphaTarget(0);
          d.fx = null;
          d.fy = null;
        })
    )
    .on("mouseenter", (_, hovered) => {
      const neighbors = adjacency.get(hovered.id) || new Set([hovered.id]);
      node.attr("opacity", (d) => (neighbors.has(d.id) ? 1 : 0.25));
      link.attr("opacity", (l) =>
        l.source.id === hovered.id || l.target.id === hovered.id ? 0.95 : 0.14
      );
    })
    .on("mouseleave", () => {
      node.attr("opacity", 1);
      link.attr("opacity", 0.68);
    })
    .on("click", (_, d) => {
      if (d.type === "article" && d.id !== current) {
        emit("navigate", d.id);
      }
    });

  node
    .append("circle")
    .attr("r", (d) => {
      if (d.id === current) return 10.5;
      if (d.type === "tag") return 5.5;
      return 7.5;
    })
    .attr("fill", (d) => {
      if (d.id === current) return colors.currentFill;
      if (d.type === "tag") return colors.tagFill;
      return colors.articleFill;
    })
    .attr("stroke", (d) => {
      if (d.id === current) return colors.currentStroke;
      if (d.type === "tag") return colors.tagRing;
      return colors.articleRing;
    })
    .attr("stroke-width", (d) => (d.id === current ? 3 : 2));

  node
    .append("text")
    .text((d) => {
      const label = d.type === "tag" ? `#${d.title}` : d.title;
      return label.length > 13 ? label.slice(0, 12) + "…" : label;
    })
    .attr("x", (d) => (d.type === "tag" ? 8 : 13))
    .attr("y", 4)
    .attr("font-size", (d) => (d.type === "tag" ? "10px" : "11px"))
    .attr("font-weight", (d) => (d.id === current ? "700" : "600"))
    .attr("fill", (d) =>
      d.id === current ? colors.currentText : colors.otherText
    )
    .attr("pointer-events", "none");

  simulation.on("tick", () => {
    link
      .attr("x1", (d) => d.source.x)
      .attr("y1", (d) => d.source.y)
      .attr("x2", (d) => d.target.x)
      .attr("y2", (d) => d.target.y);
    node.attr("transform", (d) => `translate(${d.x},${d.y})`);
  });
}

watch(
  () => props.currentSlug,
  async () => {
    loading.value = true;
    await fetchGraph();
    buildGraph(graphData.value);
  }
);

watch([graphData, isDark], () => {
  if (graphData.value) buildGraph(graphData.value);
});

onMounted(async () => {
  await fetchGraph();
  buildGraph(graphData.value);

  resizeObserver = new ResizeObserver(() => {
    if (graphData.value) buildGraph(graphData.value);
  });
  if (container.value) resizeObserver.observe(container.value);
});

onUnmounted(() => {
  simulation?.stop();
  resizeObserver?.disconnect();
});
</script>

<template>
  <div class="kg-wrapper">
    <div class="kg-head">
      <h2>知识图谱</h2>
      <button
        v-if="graphData"
        type="button"
        class="kg-reset"
        title="重置画布缩放"
        @click="resetZoom"
      >
        重置 ⟲
      </button>
    </div>

    <p v-if="loading" class="kg-status">正在构建关联图谱…</p>
    <p v-else-if="!graphData" class="kg-status">暂无关联图谱数据</p>
    <div v-else ref="container" class="kg-canvas"></div>

    <div class="kg-legend" aria-hidden="true">
      <span><i class="kg-dot kg-dot--self"></i>当前文章</span>
      <span><i class="kg-dot kg-dot--article"></i>关联笔记</span>
      <span><i class="kg-dot kg-dot--tag"></i>共同标签</span>
    </div>
  </div>
</template>

<style scoped>
.kg-wrapper {
  margin-top: 2px;
}

.kg-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
}

.kg-head h2 {
  margin: 0;
  font: 800 12.5px/1.4 "Space Grotesk", "Noto Sans SC", sans-serif;
  color: var(--brand);
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.kg-reset {
  cursor: pointer;
  border: 1px solid var(--line);
  border-radius: 7px;
  background: var(--bg-subtle);
  color: var(--muted);
  padding: 3px 8px;
  font: 700 10.5px/1.2 "DM Sans", "Noto Sans SC", sans-serif;
  transition: border-color 0.16s ease, color 0.16s ease;
}

.kg-reset:hover {
  border-color: var(--brand-2);
  color: var(--brand-2);
}

.kg-canvas {
  width: 100%;
  height: 248px;
  background: var(--kg-bg);
  border-radius: 14px;
  border: 1px solid var(--kg-border);
  overflow: hidden;
  transition: background 0.28s ease, border-color 0.28s ease;
}

.kg-status {
  font-size: 12.5px;
  color: var(--muted);
  text-align: center;
  padding: 28px 0;
  border-radius: 14px;
  background: var(--bg-subtle);
}

.kg-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 9px;
  font-size: 11px;
  color: var(--muted);
}

.kg-legend span {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.kg-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  display: inline-block;
}

.kg-dot--self {
  background: var(--brand-2);
}

.kg-dot--article {
  background: #2563eb;
}

[data-theme="dark"] .kg-dot--article {
  background: #38bdf8;
}

.kg-dot--tag {
  background: var(--brand);
}
</style>
