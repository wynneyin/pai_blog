import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Compass, Layers, LocateFixed, Minus, Pause, Play, Plus, Sparkles } from 'lucide-react';
import { CLUSTERS, EDGES, NODES } from '../data/aiInfraData';
import { ClusterId, InfraNode, LicenseType, MemoryCircuit } from '../types';

interface SimNode extends InfraNode {
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetCx: number;
  targetCy: number;
  radius: number;
}

interface SimEdge {
  source: SimNode;
  target: SimNode;
  label: string;
  phase: number;
}

interface Props {
  selectedId: string;
  onSelectNode: (id: string) => void;
  activeCluster: ClusterId | 'all';
  licenseFilter: 'all' | LicenseType;
  searchQuery: string;
  activeCircuit: MemoryCircuit | null;
  circuitStepIndex: number | null;
  masteredIds: Set<string>;
  lightMode: boolean;
  flyToTrigger: number;
}

export const ConstellationCanvas: React.FC<Props> = ({
  selectedId,
  onSelectNode,
  activeCluster,
  licenseFilter,
  searchQuery,
  activeCircuit,
  circuitStepIndex,
  masteredIds,
  lightMode,
  flyToTrigger,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const minimapRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const [physicsOn, setPhysicsOn] = useState(true);
  const [hopDepth, setHopDepth] = useState<1 | 2>(1);
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  // Build mutable simulation world once
  const world = useMemo(() => {
    const clusterMap = Object.fromEntries(CLUSTERS.map((c) => [c.id, c]));
    const simNodes: SimNode[] = NODES.map((n, idx) => {
      const c = clusterMap[n.cluster];
      const cx = Math.cos(c.angle) * c.orbitRadius;
      const cy = Math.sin(c.angle) * c.orbitRadius;
      const golden = (idx * 2.399963) % (Math.PI * 2);
      const r = n.hub ? 24 : 58 + (idx % 4) * 24;
      return {
        ...n,
        targetCx: cx,
        targetCy: cy,
        x: cx + Math.cos(golden) * r,
        y: cy + Math.sin(golden) * r,
        vx: 0,
        vy: 0,
        radius: n.hub ? 14 : 9,
      };
    });

    const nodeById: Record<string, SimNode> = {};
    const adj: Record<string, Set<string>> = {};
    simNodes.forEach((n) => {
      nodeById[n.id] = n;
      adj[n.id] = new Set();
    });

    const simEdges: SimEdge[] = EDGES.map((e, i) => {
      if (adj[e.source]) adj[e.source].add(e.target);
      if (adj[e.target]) adj[e.target].add(e.source);
      return {
        source: nodeById[e.source],
        target: nodeById[e.target],
        label: e.label,
        phase: (i * 0.17) % 1,
      };
    }).filter((e) => e.source && e.target);

    // Pre-generate background stars
    const stars = Array.from({ length: 130 }, (_, i) => ({
      x: ((i * 997) % 2200) - 1100,
      y: ((i * 613) % 1600) - 800,
      size: (i % 3) * 0.65 + 0.6,
      twinkle: i * 0.7,
    }));

    // Pre-warm physics 150 ticks for stable initial constellation layout
    for (let tick = 0; tick < 150; tick++) {
      for (let i = 0; i < simNodes.length; i++) {
        const a = simNodes[i];
        for (let j = i + 1; j < simNodes.length; j++) {
          const b = simNodes[j];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const d2 = dx * dx + dy * dy + 0.1;
          const minD = a.cluster === b.cluster ? 95 : 135;
          if (d2 < minD * minD * 2.2) {
            const d = Math.sqrt(d2);
            const f = (a.cluster === b.cluster ? 640 : 920) / d2;
            a.vx -= (dx / d) * f;
            a.vy -= (dy / d) * f;
            b.vx += (dx / d) * f;
            b.vy += (dy / d) * f;
          }
        }
      }
      for (const e of simEdges) {
        const dx = e.target.x - e.source.x;
        const dy = e.target.y - e.source.y;
        const d = Math.sqrt(dx * dx + dy * dy) || 1;
        const ideal = e.source.cluster === e.target.cluster ? 78 : 210;
        const k = e.source.cluster === e.target.cluster ? 0.017 : 0.0042;
        const f = (d - ideal) * k;
        e.source.vx += (dx / d) * f;
        e.source.vy += (dy / d) * f;
        e.target.vx -= (dx / d) * f;
        e.target.vy -= (dy / d) * f;
      }
      for (const n of simNodes) {
        const pull = n.hub ? 0.035 : 0.019;
        n.vx = (n.vx + (n.targetCx - n.x) * pull) * 0.82;
        n.vy = (n.vy + (n.targetCy - n.y) * pull) * 0.82;
        n.x += n.vx;
        n.y += n.vy;
      }
    }

    return { simNodes, nodeById, simEdges, adj, clusterMap, stars };
  }, []);

  const camRef = useRef<{
    x: number;
    y: number;
    zoom: number;
    targetX?: number;
    targetY?: number;
    targetZoom?: number;
  }>({ x: 0, y: 0, zoom: 0.88 });

  const interactionRef = useRef<{
    draggingNode: SimNode | null;
    panning: boolean;
    panStartX: number;
    panStartY: number;
    camStartX: number;
    camStartY: number;
    moved: boolean;
    width: number;
    height: number;
    dpr: number;
    tick: number;
  }>({
    draggingNode: null,
    panning: false,
    panStartX: 0,
    panStartY: 0,
    camStartX: 0,
    camStartY: 0,
    moved: false,
    width: 900,
    height: 680,
    dpr: 1,
    tick: 0,
  });

  // Smooth fly-to whenever flyToTrigger bumps
  useEffect(() => {
    if (flyToTrigger === 0) return;
    const target = world.nodeById[selectedId];
    if (target) {
      camRef.current.targetX = target.x;
      camRef.current.targetY = target.y;
      camRef.current.targetZoom = Math.max(camRef.current.zoom, 1.12);
    }
  }, [flyToTrigger, selectedId, world]);

  // Also fly to cluster center when selecting a single cluster
  useEffect(() => {
    if (activeCluster === 'all') return;
    const c = world.clusterMap[activeCluster];
    if (c) {
      camRef.current.targetX = Math.cos(c.angle) * c.orbitRadius * 0.88;
      camRef.current.targetY = Math.sin(c.angle) * c.orbitRadius * 0.88;
      camRef.current.targetZoom = 1.15;
    }
  }, [activeCluster, world]);

  // Keep latest props in a ref for the 60fps loop
  const propsRef = useRef({
    selectedId,
    hoveredId,
    activeCluster,
    licenseFilter,
    searchQuery,
    activeCircuit,
    circuitStepIndex,
    masteredIds,
    lightMode,
    physicsOn,
    hopDepth,
  });
  propsRef.current = {
    selectedId,
    hoveredId,
    activeCluster,
    licenseFilter,
    searchQuery,
    activeCircuit,
    circuitStepIndex,
    masteredIds,
    lightMode,
    physicsOn,
    hopDepth,
  };

  const matchesFilter = (n: InfraNode) => {
    const p = propsRef.current;
    if (p.activeCluster !== 'all' && n.cluster !== p.activeCluster) return false;
    if (p.licenseFilter !== 'all' && n.license !== p.licenseFilter) return false;
    if (p.searchQuery) {
      const q = p.searchQuery.toLowerCase();
      const hay = `${n.name} ${n.tagline} ${n.memoryHook} ${n.org} ${n.tags.join(' ')} ${n.hardware.join(' ')}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  };

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const resize = () => {
      const rect = container.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      interactionRef.current.width = rect.width;
      interactionRef.current.height = rect.height;
      interactionRef.current.dpr = dpr;
      canvas.width = rect.width * dpr;
      canvas.height = rect.height * dpr;
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);

    let rafId = 0;

    const renderFrame = () => {
      const st = interactionRef.current;
      const cam = camRef.current;
      const p = propsRef.current;
      st.tick += 1;

      // Camera smooth glide
      if (cam.targetX !== undefined && cam.targetY !== undefined && cam.targetZoom !== undefined) {
        cam.x += (cam.targetX - cam.x) * 0.12;
        cam.y += (cam.targetY - cam.y) * 0.12;
        cam.zoom += (cam.targetZoom - cam.zoom) * 0.12;
        if (Math.hypot(cam.targetX - cam.x, cam.targetY - cam.y) < 0.4 && Math.abs(cam.targetZoom - cam.zoom) < 0.005) {
          cam.targetX = undefined;
          cam.targetY = undefined;
          cam.targetZoom = undefined;
        }
      }

      // Live micro-physics
      if (p.physicsOn) {
        const nodes = world.simNodes;
        for (let i = 0; i < nodes.length; i++) {
          const a = nodes[i];
          for (let j = i + 1; j < nodes.length; j++) {
            const b = nodes[j];
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const d2 = dx * dx + dy * dy + 0.1;
            const minD = a.cluster === b.cluster ? 95 : 135;
            if (d2 < minD * minD * 2.1) {
              const d = Math.sqrt(d2);
              const f = (a.cluster === b.cluster ? 560 : 820) / d2;
              a.vx -= (dx / d) * f;
              a.vy -= (dy / d) * f;
              b.vx += (dx / d) * f;
              b.vy += (dy / d) * f;
            }
          }
        }
        for (const e of world.simEdges) {
          const dx = e.target.x - e.source.x;
          const dy = e.target.y - e.source.y;
          const d = Math.sqrt(dx * dx + dy * dy) || 1;
          const ideal = e.source.cluster === e.target.cluster ? 78 : 210;
          const k = e.source.cluster === e.target.cluster ? 0.015 : 0.0038;
          const f = (d - ideal) * k;
          e.source.vx += (dx / d) * f;
          e.source.vy += (dy / d) * f;
          e.target.vx -= (dx / d) * f;
          e.target.vy -= (dy / d) * f;
        }
        for (const n of nodes) {
          if (n === st.draggingNode) {
            n.vx = 0;
            n.vy = 0;
            continue;
          }
          const pull = n.hub ? 0.032 : 0.017;
          // Gentle orbital micro-breathing
          const breathX = Math.cos(st.tick * 0.012 + n.radius) * 0.035;
          const breathY = Math.sin(st.tick * 0.012 + n.radius) * 0.035;
          n.vx = (n.vx + (n.targetCx - n.x) * pull + breathX) * 0.82;
          n.vy = (n.vy + (n.targetCy - n.y) * pull + breathY) * 0.82;
          n.x += n.vx;
          n.y += n.vy;
        }
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const { width: w, height: h, dpr } = st;
      const toScreen = (wx: number, wy: number) => ({
        x: w / 2 + (wx - cam.x) * cam.zoom,
        y: h / 2 + (wy - cam.y) * cam.zoom,
      });

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, w, h);

      // 1. Background Starfield (Dark Nebula) or Precision Blueprint Grid (Light)
      if (!p.lightMode) {
        const bgGrad = ctx.createRadialGradient(w * 0.5, h * 0.48, 30, w * 0.5, h * 0.5, Math.max(w, h) * 0.8);
        bgGrad.addColorStop(0, '#0b132b');
        bgGrad.addColorStop(0.55, '#060a18');
        bgGrad.addColorStop(1, '#03050c');
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, w, h);

        // Parallax twinkling stars
        for (const s of world.stars) {
          const sx = ((w / 2 + (s.x - cam.x * 0.25)) % w + w) % w;
          const sy = ((h / 2 + (s.y - cam.y * 0.25)) % h + h) % h;
          const alpha = 0.22 + 0.28 * Math.sin(st.tick * 0.025 + s.twinkle);
          ctx.fillStyle = `rgba(186, 230, 253, ${alpha})`;
          ctx.beginPath();
          ctx.arc(sx, sy, s.size, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(0, 0, w, h);
      }

      // Subtle coordinate grid & central orbital ring
      const gridStep = 56 * cam.zoom;
      if (gridStep > 18) {
        ctx.strokeStyle = p.lightMode ? 'rgba(15,23,42,0.045)' : 'rgba(56,189,248,0.045)';
        ctx.lineWidth = 1;
        const ox = (w / 2 - cam.x * cam.zoom) % gridStep;
        const oy = (h / 2 - cam.y * cam.zoom) % gridStep;
        ctx.beginPath();
        for (let x = ox; x < w; x += gridStep) {
          ctx.moveTo(x, 0);
          ctx.lineTo(x, h);
        }
        for (let y = oy; y < h; y += gridStep) {
          ctx.moveTo(0, y);
          ctx.lineTo(w, y);
        }
        ctx.stroke();
      }

      // Central core orbital track
      const centerPos = toScreen(0, 0);
      ctx.strokeStyle = p.lightMode ? 'rgba(99,102,241,0.10)' : 'rgba(56,189,248,0.11)';
      ctx.setLineDash([6, 8]);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(centerPos.x, centerPos.y, 272 * cam.zoom, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // 2. Compute Focus Neighborhood (1-hop or 2-hop) or Active Memory Circuit
      const focusId = p.hoveredId || p.selectedId;
      const circuitSet = p.activeCircuit ? new Set(p.activeCircuit.nodes) : null;
      const hop1Set = new Set<string>();
      const hop2Set = new Set<string>();
      if (focusId) {
        hop1Set.add(focusId);
        (world.adj[focusId] || new Set()).forEach((n1) => {
          hop1Set.add(n1);
          if (p.hopDepth === 2) {
            (world.adj[n1] || new Set()).forEach((n2) => hop2Set.add(n2));
          }
        });
      }

      // 3. Draw 7 Constellation Nebulae
      for (const c of CLUSTERS) {
        if (p.activeCluster !== 'all' && p.activeCluster !== c.id) continue;
        const cx = Math.cos(c.angle) * c.orbitRadius;
        const cy = Math.sin(c.angle) * c.orbitRadius;
        const pos = toScreen(cx, cy);
        const col = p.lightMode ? c.colorLight : c.colorDark;
        const rScreen = 135 * cam.zoom;

        const neb = ctx.createRadialGradient(pos.x, pos.y, 6, pos.x, pos.y, rScreen);
        neb.addColorStop(0, col + (p.lightMode ? '1c' : '29'));
        neb.addColorStop(0.65, col + (p.lightMode ? '08' : '0c'));
        neb.addColorStop(1, col + '00');
        ctx.fillStyle = neb;
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, rScreen, 0, Math.PI * 2);
        ctx.fill();

        // Cluster header badge on canvas
        ctx.font = '700 12.5px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = col + (p.lightMode ? 'dd' : 'cc');
        ctx.fillText(`✦ ${c.name}`, pos.x, pos.y - rScreen * 0.75);
      }

      // 4. Draw Curved Neural Synapse Edges & Flowing Photon Particles
      for (const e of world.simEdges) {
        const sMatch = matchesFilter(e.source);
        const tMatch = matchesFilter(e.target);
        if (!sMatch && !tMatch) continue;

        const p1 = toScreen(e.source.x, e.source.y);
        const p2 = toScreen(e.target.x, e.target.y);

        const inCircuit = circuitSet && circuitSet.has(e.source.id) && circuitSet.has(e.target.id);
        const isHop1Edge = !circuitSet && focusId && (e.source.id === focusId || e.target.id === focusId);
        const isHop2Edge =
          !circuitSet &&
          !isHop1Edge &&
          p.hopDepth === 2 &&
          hop1Set.has(e.source.id) &&
          (hop1Set.has(e.target.id) || hop2Set.has(e.target.id));

        let alpha = p.lightMode ? 0.14 : 0.14;
        let lineW = 1;
        if (circuitSet) {
          alpha = inCircuit ? 0.9 : 0.04;
          lineW = inCircuit ? 2.4 : 0.8;
        } else if (focusId) {
          if (isHop1Edge) {
            alpha = 0.88;
            lineW = 2.2;
          } else if (isHop2Edge) {
            alpha = 0.34;
            lineW = 1.25;
          } else {
            alpha = 0.055;
            lineW = 0.8;
          }
        }
        if (!sMatch || !tMatch) alpha *= 0.2;

        const sCol = p.lightMode
          ? world.clusterMap[e.source.cluster].colorLight
          : world.clusterMap[e.source.cluster].colorDark;

        const midX = (p1.x + p2.x) * 0.5;
        const midY = (p1.y + p2.y) * 0.5;
        const dx = p2.x - p1.x;
        const dy = p2.y - p1.y;
        const ctrlX = midX - dy * 0.09;
        const ctrlY = midY + dx * 0.09;

        ctx.strokeStyle =
          inCircuit || isHop1Edge
            ? sCol
            : p.lightMode
            ? `rgba(71, 85, 105, ${alpha})`
            : `rgba(148, 163, 184, ${alpha})`;
        ctx.lineWidth = lineW;
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.quadraticCurveTo(ctrlX, ctrlY, p2.x, p2.y);
        ctx.stroke();

        // Photon energy pulses & semantic memory relation pills
        if (inCircuit || isHop1Edge) {
          const t = (st.tick * 0.013 + e.phase) % 1;
          const inv = 1 - t;
          const px = inv * inv * p1.x + 2 * inv * t * ctrlX + t * t * p2.x;
          const py = inv * inv * p1.y + 2 * inv * t * ctrlY + t * t * p2.y;

          ctx.save();
          ctx.shadowColor = sCol;
          ctx.shadowBlur = 10;
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(px, py, 3.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          if (isHop1Edge && cam.zoom >= 0.74) {
            const lx = 0.25 * p1.x + 0.5 * ctrlX + 0.25 * p2.x;
            const ly = 0.25 * p1.y + 0.5 * ctrlY + 0.25 * p2.y;
            ctx.font = '500 11.5px system-ui, -apple-system, sans-serif';
            const tw = ctx.measureText(e.label).width + 12;
            ctx.fillStyle = p.lightMode ? 'rgba(255,255,255,0.93)' : 'rgba(9,14,28,0.88)';
            ctx.strokeStyle = sCol + '66';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.roundRect(lx - tw / 2, ly - 9, tw, 18, 6);
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = p.lightMode ? '#0f172a' : '#e2e8f0';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(e.label, lx, ly);
          }
        }
      }

      // 5. Draw Nodes (Memory Hubs, Satellites, Closed-Source Diamonds & Mastery Crowns)
      for (const n of world.simNodes) {
        const matched = matchesFilter(n);
        const pos = toScreen(n.x, n.y);
        if (pos.x < -90 || pos.x > w + 90 || pos.y < -90 || pos.y > h + 90) continue;

        const cMeta = world.clusterMap[n.cluster];
        const col = p.lightMode ? cMeta.colorLight : cMeta.colorDark;
        const isSelected = n.id === p.selectedId;
        const isHovered = n.id === p.hoveredId;
        const isMastered = p.masteredIds.has(n.id);
        const inCircuit = circuitSet ? circuitSet.has(n.id) : false;
        const circuitOrder = p.activeCircuit ? p.activeCircuit.nodes.indexOf(n.id) : -1;
        const isActiveTourStep =
          p.activeCircuit && p.circuitStepIndex !== null && circuitOrder === p.circuitStepIndex;

        const inFocus = circuitSet
          ? inCircuit
          : !focusId || hop1Set.has(n.id) || (p.hopDepth === 2 && hop2Set.has(n.id));

        ctx.globalAlpha = matched ? (inFocus ? 1 : 0.18) : 0.06;
        const r = n.radius * Math.max(0.78, Math.min(cam.zoom, 1.4));

        // Outer neon halo for hubs, selected, hovered, or tour nodes
        if (n.hub || isSelected || isHovered || inCircuit) {
          const pulse = 1 + 0.14 * Math.sin(st.tick * 0.065 + n.x);
          ctx.save();
          if (!p.lightMode && (isSelected || isHovered || isActiveTourStep)) {
            ctx.shadowColor = col;
            ctx.shadowBlur = 18;
          }
          ctx.strokeStyle = isActiveTourStep ? '#facc15' : col;
          ctx.lineWidth = isSelected || isActiveTourStep ? 2.6 : 1.4;
          ctx.beginPath();
          ctx.arc(pos.x, pos.y, r * (isSelected || isActiveTourStep ? 1.95 : 1.55) * pulse, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        // Mastered golden memory ring
        if (isMastered) {
          ctx.strokeStyle = '#fbbf24';
          ctx.setLineDash([3, 3]);
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(pos.x, pos.y, r * 2.15, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
        }

        // Core shape: Diamond for Closed-Source/Vendor tools, Orb for Open-Source
        ctx.save();
        if (!p.lightMode && inFocus) {
          ctx.shadowColor = col;
          ctx.shadowBlur = n.hub ? 14 : 8;
        }
        ctx.fillStyle = col;
        ctx.beginPath();
        if (n.license === 'closed') {
          const dr = r * 1.24;
          ctx.moveTo(pos.x, pos.y - dr);
          ctx.lineTo(pos.x + dr, pos.y);
          ctx.lineTo(pos.x, pos.y + dr);
          ctx.lineTo(pos.x - dr, pos.y);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = p.lightMode ? '#b45309' : '#fef08a';
          ctx.lineWidth = 2;
          ctx.stroke();
        } else {
          ctx.arc(pos.x, pos.y, r, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = p.lightMode ? '#ffffff' : '#0b1120';
          ctx.lineWidth = 2;
          ctx.stroke();
        }
        ctx.restore();

        // Circuit step number badge
        if (inCircuit && circuitOrder >= 0) {
          ctx.fillStyle = isActiveTourStep ? '#facc15' : '#0f172a';
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(pos.x + r * 0.95, pos.y - r * 0.95, 8.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = isActiveTourStep ? '#0f172a' : '#ffffff';
          ctx.font = '700 10px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(String(circuitOrder + 1), pos.x + r * 0.95, pos.y - r * 0.95);
        }

        // Crisp readable label
        const showLabel = n.hub || isSelected || isHovered || inCircuit || inFocus || cam.zoom > 0.96;
        if (showLabel && matched) {
          ctx.font =
            n.hub || isSelected
              ? '700 12.5px system-ui, -apple-system, sans-serif'
              : '500 12px system-ui, -apple-system, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'top';
          const ly = pos.y + r + 6;
          ctx.lineWidth = 3.5;
          ctx.strokeStyle = p.lightMode ? 'rgba(255,255,255,0.95)' : 'rgba(5,8,20,0.92)';
          ctx.strokeText(n.name, pos.x, ly);
          ctx.fillStyle = isSelected ? col : p.lightMode ? '#0f172a' : '#f1f5f9';
          ctx.fillText(n.name, pos.x, ly);
        }
      }

      ctx.globalAlpha = 1;
      ctx.restore();

      // 6. Render Live Radar Minimap
      const mini = minimapRef.current;
      if (mini) {
        const mctx = mini.getContext('2d');
        if (mctx) {
          const mw = mini.width;
          const mh = mini.height;
          mctx.clearRect(0, 0, mw, mh);
          const scale = 0.125;
          for (const n of world.simNodes) {
            const mx = mw / 2 + n.x * scale;
            const my = mh / 2 + n.y * scale;
            const col = p.lightMode
              ? world.clusterMap[n.cluster].colorLight
              : world.clusterMap[n.cluster].colorDark;
            mctx.fillStyle = n.id === p.selectedId ? '#ffffff' : col;
            mctx.beginPath();
            mctx.arc(mx, my, n.hub ? 2.6 : 1.6, 0, Math.PI * 2);
            mctx.fill();
          }
          // Viewport frame rectangle
          const vw = (w / cam.zoom) * scale;
          const vh = (h / cam.zoom) * scale;
          const vx = mw / 2 + cam.x * scale - vw / 2;
          const vy = mh / 2 + cam.y * scale - vh / 2;
          mctx.strokeStyle = p.lightMode ? 'rgba(15,23,42,0.55)' : 'rgba(56,189,248,0.75)';
          mctx.lineWidth = 1.2;
          mctx.strokeRect(vx, vy, vw, vh);
        }
      }

      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [world]);

  // Pointer hit-test & interaction handlers
  const hitTest = (sx: number, sy: number): SimNode | null => {
    const cam = camRef.current;
    const { width: w, height: h } = interactionRef.current;
    for (let i = world.simNodes.length - 1; i >= 0; i--) {
      const n = world.simNodes[i];
      if (!matchesFilter(n)) continue;
      const px = w / 2 + (n.x - cam.x) * cam.zoom;
      const py = h / 2 + (n.y - cam.y) * cam.zoom;
      const hitR = Math.max(15, n.radius * cam.zoom + 7);
      if (Math.hypot(sx - px, sy - py) <= hitR) return n;
    }
    return null;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    const st = interactionRef.current;
    st.moved = false;
    camRef.current.targetX = undefined;

    const hit = hitTest(sx, sy);
    if (hit) {
      st.draggingNode = hit;
    } else {
      st.panning = true;
      st.panStartX = e.clientX;
      st.panStartY = e.clientY;
      st.camStartX = camRef.current.x;
      st.camStartY = camRef.current.y;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    const st = interactionRef.current;
    const cam = camRef.current;

    if (st.draggingNode) {
      st.moved = true;
      st.draggingNode.x = (sx - st.width / 2) / cam.zoom + cam.x;
      st.draggingNode.y = (sy - st.height / 2) / cam.zoom + cam.y;
      return;
    }
    if (st.panning) {
      const dx = e.clientX - st.panStartX;
      const dy = e.clientY - st.panStartY;
      if (Math.hypot(dx, dy) > 3) st.moved = true;
      cam.x = st.camStartX - dx / cam.zoom;
      cam.y = st.camStartY - dy / cam.zoom;
      return;
    }
    const hit = hitTest(sx, sy);
    setHoveredId(hit ? hit.id : null);
    e.currentTarget.style.cursor = hit ? 'pointer' : 'grab';
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    const st = interactionRef.current;
    if (!st.moved) {
      const hit = hitTest(sx, sy);
      if (hit) onSelectNode(hit.id);
    }
    st.draggingNode = null;
    st.panning = false;
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const rect = e.currentTarget.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    const st = interactionRef.current;
    const cam = camRef.current;
    cam.targetX = undefined;

    const wxBefore = (sx - st.width / 2) / cam.zoom + cam.x;
    const wyBefore = (sy - st.height / 2) / cam.zoom + cam.y;
    const factor = e.deltaY < 0 ? 1.13 : 0.88;
    cam.zoom = Math.max(0.42, Math.min(2.6, cam.zoom * factor));
    const wxAfter = (sx - st.width / 2) / cam.zoom + cam.x;
    const wyAfter = (sy - st.height / 2) / cam.zoom + cam.y;
    cam.x += wxBefore - wxAfter;
    cam.y += wyBefore - wyAfter;
  };

  const adjustZoom = (factor: number) => {
    const cam = camRef.current;
    cam.targetX = cam.x;
    cam.targetY = cam.y;
    cam.targetZoom = Math.max(0.45, Math.min(2.5, cam.zoom * factor));
  };

  const resetCamera = () => {
    camRef.current.targetX = 0;
    camRef.current.targetY = 0;
    camRef.current.targetZoom = 0.88;
  };

  return (
    <div ref={containerRef} className="relative w-full h-full min-h-[560px] overflow-hidden select-none">
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onWheel={handleWheel}
        className="block w-full h-full touch-none"
      />

      {/* Bottom-Left Live Constellation Radar Minimap */}
      <div
        className={`hidden md:flex flex-col gap-1.5 absolute bottom-4 left-4 rounded-2xl border p-2.5 shadow-xl pointer-events-none ${
          lightMode
            ? 'bg-white/85 border-slate-200 text-slate-700'
            : 'bg-slate-950/80 border-white/10 text-slate-300 backdrop-blur-md'
        }`}
      >
        <div className="flex items-center justify-between text-[11px] font-medium px-0.5 opacity-80">
          <span className="inline-flex items-center gap-1">
            <Compass className="w-3.5 h-3.5 text-cyan-400" /> 星域雷达
          </span>
          <span>7 星系</span>
        </div>
        <canvas ref={minimapRef} width={146} height={106} className="rounded-lg bg-slate-900/40" />
      </div>

      {/* Top-Right Floating Graph Controls */}
      <div
        className={`absolute top-4 right-4 flex flex-col gap-1.5 rounded-2xl border p-1.5 shadow-xl ${
          lightMode
            ? 'bg-white/90 border-slate-200 text-slate-700'
            : 'bg-slate-950/80 border-white/10 text-slate-200 backdrop-blur-md'
        }`}
      >
        <button
          onClick={() => adjustZoom(1.22)}
          title="放大星图"
          className="p-2 rounded-xl hover:bg-cyan-500/15 hover:text-cyan-400 transition"
        >
          <Plus className="w-4 h-4" />
        </button>
        <button
          onClick={() => adjustZoom(0.82)}
          title="缩小星图"
          className="p-2 rounded-xl hover:bg-cyan-500/15 hover:text-cyan-400 transition"
        >
          <Minus className="w-4 h-4" />
        </button>
        <button
          onClick={resetCamera}
          title="重置全局视角"
          className="p-2 rounded-xl hover:bg-cyan-500/15 hover:text-cyan-400 transition"
        >
          <LocateFixed className="w-4 h-4" />
        </button>
        <div className="h-px bg-slate-500/20 mx-1" />
        <button
          onClick={() => setHopDepth((d) => (d === 1 ? 2 : 1))}
          title="切换 1-Hop 直接关联 / 2-Hop 跨层记忆扩散"
          className={`px-2 py-1.5 rounded-xl text-[11px] font-semibold transition flex items-center justify-center gap-1 ${
            hopDepth === 2 ? 'bg-cyan-500/20 text-cyan-400' : 'hover:bg-cyan-500/10'
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          {hopDepth}H
        </button>
        <button
          onClick={() => setPhysicsOn((v) => !v)}
          title={physicsOn ? '暂停星轨微动' : '开启星轨微动'}
          className={`p-2 rounded-xl transition ${
            physicsOn ? 'text-emerald-400 hover:bg-emerald-500/15' : 'text-slate-400 hover:bg-slate-500/15'
          }`}
        >
          {physicsOn ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
        </button>
      </div>

      {/* Bottom-Right Legend Bar */}
      <div
        className={`hidden sm:flex items-center gap-3.5 absolute bottom-4 right-4 rounded-2xl border px-3.5 py-2 text-xs shadow-lg ${
          lightMode
            ? 'bg-white/90 border-slate-200 text-slate-600'
            : 'bg-slate-950/80 border-white/10 text-slate-300 backdrop-blur-md'
        }`}
      >
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-cyan-400 ring-2 ring-cyan-400/40" />
          核心记忆枢纽
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rotate-45 bg-amber-400 border border-yellow-200" />
          闭源/官方利器
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-amber-400" />
          金色虚线环 = 已点亮掌握
        </span>
      </div>
    </div>
  );
};
