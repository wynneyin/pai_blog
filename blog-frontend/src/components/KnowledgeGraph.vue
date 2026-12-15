<script setup>
import * as d3 from "d3";
import { computed, onMounted, onUnmounted, ref, watch } from "vue";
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
const hasNeighbors = computed(() => {
  const links = graphData.value?.links || [];
  return links.some(
    (l) => l.source === props.currentSlug || l.target === props.currentSlug
  );
});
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
      wikiStroke: "#5a5a56",
      tagStroke: "#3a3a37",
      arrow: "#6f6f6b",
      currentFill: "#e9e9e6",
      currentStroke: "#121212",
      tagFill: "#6f6f6b",
      tagRing: "#121212",
      articleFill: "#8fb3d6",
      articleRing: "#121212",
      currentText: "#e9e9e6",
      otherText: "#9a9a95"
    };
  }
  return {
    wikiStroke: "#b5b5b0",
    tagStroke: "#d9d9d4",
    arrow: "#9b9b96",
    currentFill: "#1b1b1a",
    currentStroke: "#fdfdfc",
    tagFill: "#b5b5b0",
    tagRing: "#fdfdfc",
    articleFill: "#2f5d8a",
    articleRing: "#fdfdfc",
    currentText: "#1b1b1a",
    otherText: "#6e6e6a"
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
    .attr("stroke-width", 1)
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
      if (d.id === current) return 6;
      if (d.type === "tag") return 3.5;
      return 4.5;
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
    .attr("stroke-width", 1.5);

  node
    .append("text")
    .text((d) => {
      const label = d.type === "tag" ? `#${d.title}` : d.title;
      return label.length > 13 ? label.slice(0, 12) + "…" : label;
    })
    .attr("x", (d) => (d.id === current ? 10 : 8))
    .attr("y", 4)
    .attr("font-size", (d) => (d.type === "tag" ? "10px" : "11px"))
    .attr("font-weight", (d) => (d.id === current ? "600" : "400"))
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
  <div v-show="hasNeighbors" class="kg-wrapper">
    <div class="kg-head">
      <h2>关联图谱</h2>
      <button
        v-if="graphData"
        type="button"
        class="kg-reset"
        title="重置画布缩放"
        @click="resetZoom"
      >
        重置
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
.kg-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  margin-bottom: 10px;
}

.kg-head h2 {
  margin: 0;
  font-size: 12px;
  font-weight: 500;
  color: var(--muted-2);
}

.kg-reset {
  cursor: pointer;
  border: 0;
  background: none;
  padding: 0;
  color: var(--muted-2);
  font-size: 12px;
}

.kg-reset:hover {
  color: var(--ink);
}

.kg-canvas {
  width: 100%;
  height: 220px;
  border: 1px solid var(--line);
  border-radius: 6px;
  overflow: hidden;
}

.kg-status {
  margin: 0;
  padding: 12px 0;
  font-size: 12.5px;
  color: var(--muted-2);
}

.kg-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 8px;
  font-size: 11.5px;
  color: var(--muted-2);
}

.kg-legend span {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.kg-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  display: inline-block;
}

.kg-dot--self {
  background: var(--ink);
}

.kg-dot--article {
  background: var(--brand);
}

.kg-dot--tag {
  background: var(--muted-2);
}
</style>
