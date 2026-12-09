import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { PonyNode, WebConnection, ConnectionType, CustomStatus } from '../types/pony';
import { getNormalizedPonySplits, calculateLoveFlowStats, getPonyTotalOverallLove, getUserMainPony, sortPonies } from '../utils/calculations';
import { 
  Sparkles, 
  Plus, 
  ZoomIn, 
  ZoomOut, 
  Maximize2, 
  Link2, 
  Unlink, 
  Trash2, 
  AlertTriangle,
  LayoutGrid,
  ChevronDown,
  Check,
  LocateFixed
} from 'lucide-react';
import { AdminConfirmModal } from './AdminConfirmModal';
import { PonyAvatar } from './PonyAvatar';
import { useSettings } from '../context/SettingsContext';

interface NetworkWebProps {
  ponies: PonyNode[];
  connections: WebConnection[];
  selectedPonyId: string | null;
  onSelectPony: (id: string | null) => void;
  onUpdatePony: (pony: PonyNode) => void;
  onUpdatePonies?: (updatedPonies: PonyNode[]) => void;
  onDeletePony: (id: string) => void;
  onCreateConnection: (sourceId: string, targetId: string, type?: ConnectionType) => void;
  onDeleteConnection: (connId: string) => void;
  onOpenAddModal: (initialPos?: { x: number; y: number }) => void;
  onOpenFullDetailModal: (ponyId: string) => void;
  searchQuery: string;
  targetDate: string;
  statuses: CustomStatus[];
  livePulseTick?: number;
  isLayoutLocked?: boolean;
  currentUserPonyId?: string;
  currentUserId?: string;
  isAdmin?: boolean;
  isSimulatingNonAdmin?: boolean;
  canAddPony?: boolean;
  centerTrigger?: number;
}

interface ContextMenuState {
  visible: boolean;
  x: number;
  y: number;
  ponyId: string | null;
  canvasX: number;
  canvasY: number;
}

interface FlowBeamGeometry {
  key: string;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  distance: number;
  sIdx: number;
}

const FlowParticlesLayer: React.FC<{
  enabled: boolean;
  beams: FlowBeamGeometry[];
  connectionStyle: 'lines' | 'circle';
  particleColor: string;
}> = React.memo(({ enabled, beams, connectionStyle, particleColor }) => {
  const particleRefs = useRef<Array<SVGGElement | null>>([]);
  const progressRef = useRef<number>(0);

  useEffect(() => {
    if (!enabled || beams.length === 0) {
      progressRef.current = 0;
      return;
    }

    let animId: number | null = null;
    let lastUpdate = performance.now();

    const updatePositions = (t: number) => {
      for (let i = 0; i < beams.length; i++) {
        const b = beams[i];
        const el = particleRefs.current[i];
        if (!el || b.distance <= 30) continue;
        const particleT = (t + b.sIdx * 0.3) % 1;
        let px: number;
        let py: number;

        if (connectionStyle === 'circle') {
          const midX = (b.fromX + b.toX) / 2;
          const midY = (b.fromY + b.toY) / 2;
          const r = b.distance / 2;
          const angle0 = Math.atan2(b.fromY - midY, b.fromX - midX);
          const curAngle = angle0 + Math.PI * particleT;
          px = midX + r * Math.cos(curAngle);
          py = midY + r * Math.sin(curAngle);
        } else {
          px = b.fromX + (b.toX - b.fromX) * particleT;
          py = b.fromY + (b.toY - b.fromY) * particleT;
        }
        el.setAttribute('transform', `translate(${px.toFixed(1)}, ${py.toFixed(1)})`);
      }
    };

    updatePositions(progressRef.current);

    const animate = (now: number) => {
      if (typeof document !== 'undefined' && document.hidden) {
        animId = null;
        return;
      }
      const deltaMs = now - lastUpdate;
      if (deltaMs >= 42) {
        const step = 0.015 * (deltaMs / 16.67);
        lastUpdate = now;
        progressRef.current = (progressRef.current + step) % 1;
        updatePositions(progressRef.current);
      }
      animId = requestAnimationFrame(animate);
    };

    const handleVisibility = () => {
      if (!document.hidden && animId === null) {
        lastUpdate = performance.now();
        animId = requestAnimationFrame(animate);
      }
    };

    if (typeof document === 'undefined' || !document.hidden) {
      animId = requestAnimationFrame(animate);
    }
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      if (animId !== null) cancelAnimationFrame(animId);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [enabled, beams, connectionStyle]);

  if (!enabled || beams.length === 0) return null;

  return (
    <g className="pointer-events-none">
      {beams.map((b, idx) => {
        if (b.distance <= 30) return null;
        return (
          <g
            key={`particle-${b.key}`}
            ref={(el) => {
              particleRefs.current[idx] = el;
            }}
            transform={`translate(${b.fromX}, ${b.fromY})`}
          >
            <circle r={6.5} fill={particleColor} fillOpacity={0.32} />
            <circle r={3.2} fill="#ffffff" />
          </g>
        );
      })}
    </g>
  );
});

export const NetworkWeb: React.FC<NetworkWebProps> = ({
  ponies,
  connections,
  selectedPonyId,
  onSelectPony,
  onUpdatePony,
  onUpdatePonies,
  onDeletePony,
  onCreateConnection,
  onDeleteConnection,
  onOpenAddModal,
  onOpenFullDetailModal,
  searchQuery,
  targetDate,
  statuses,
  livePulseTick = 0,
  isLayoutLocked = false,
  currentUserPonyId,
  currentUserId,
  isAdmin = false,
  isSimulatingNonAdmin = false,
  canAddPony = true,
  centerTrigger = 0,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const worldGroupRef = useRef<SVGGElement>(null);
  const { theme, adminSettings } = useSettings();

  const [isInViewport, setIsInViewport] = useState(true);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  );

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]) {
          setIsInViewport(entries[0].isIntersecting);
        }
      },
      { threshold: 0.01 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => setPrefersReducedMotion(mq.matches);
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  const liveFlowAnimationsEnabled =
    Boolean(adminSettings.allowLiveFlowAnimations) && isInViewport && !prefersReducedMotion;

  const isOwner = useCallback((pony: PonyNode | null | undefined): boolean => {
    if (!pony) return false;
    if (isSimulatingNonAdmin) {
      return Boolean(currentUserPonyId && pony.id === currentUserPonyId);
    }
    return Boolean(currentUserId && pony.ownerId === currentUserId);
  }, [isSimulatingNonAdmin, currentUserId, currentUserPonyId]);

  const nodeMap = useMemo(() => new Map(ponies.map(p => [p.id, p])), [ponies]);

  const userPony = useMemo(() => {
    if (currentUserPonyId) {
      return nodeMap.get(currentUserPonyId) || null;
    }
    return currentUserId ? (ponies.find(p => p.ownerId === currentUserId) || null) : null;
  }, [nodeMap, ponies, currentUserPonyId, currentUserId]);

  // Imperative GPU-friendly pan & zoom transform (zero React re-renders during pan/zoom/center)
  const transformRef = useRef({ x: 0, y: 0, scale: 1 });
  const targetTransformRef = useRef({ x: 0, y: 0, scale: 1 });
  const animationFrameRef = useRef<number | null>(null);
  
  const [isPanning, setIsPanning] = useState(false);
  const [panStart, setPanStart] = useState({ x: 0, y: 0 });
  const [isFullScreen, setIsFullScreen] = useState(false);
  const [isHoveringMap, setIsHoveringMap] = useState(false);

  // Set of selected pony IDs (single-select by default)
  const [selectedPonyIds, setSelectedPonyIds] = useState<Set<string>>(new Set());

  // Layout Ordering Dropdown Menu
  const [isOrderDropdownOpen, setIsOrderDropdownOpen] = useState(false);

  // Connection visualization style: direct lines ('lines' / '/') vs full circle ('circle' / 'O')
  const [connectionStyle, setConnectionStyle] = useState<'lines' | 'circle'>('lines');

  // Pony Delete Confirmation State (Safe in-app modal instead of browser popup)
  const [ponyPendingDelete, setPonyPendingDelete] = useState<PonyNode | null>(null);
  
  // Connection Delete Confirmation State
  const [connectionPendingDelete, setConnectionPendingDelete] = useState<WebConnection | null>(null);

  // Node Dragging & Local View Layout Overrides (purely local client-side unless saved to Firebase by owner/admin)
  const [draggingNodeId, setDraggingNodeId] = useState<string | null>(null);
  const draggingNodeIdRef = useRef<string | null>(null);
  draggingNodeIdRef.current = draggingNodeId;
  const isPanningRef = useRef(false);
  isPanningRef.current = isPanning;
  const panStartRef = useRef({ x: 0, y: 0 });
  panStartRef.current = panStart;
  const [localDragPositions, setLocalDragPositions] = useState<Record<string, { x: number; y: number }>>({});
  const [localViewPositions, setLocalViewPositions] = useState<Record<string, { x: number; y: number }>>(() => {
    try {
      const saved = localStorage.getItem('pony_network_custom_layout_positions');
      if (saved) return JSON.parse(saved);
    } catch (e) {}
    return {};
  });
  const localViewPositionsRef = useRef<Record<string, { x: number; y: number }>>({});
  localViewPositionsRef.current = localViewPositions;
  const localDragPositionsRef = useRef<Record<string, { x: number; y: number }>>({});
  const dragStartMouseRef = useRef({ x: 0, y: 0 });
  const initialPositionsRef = useRef<Map<string, { x: number; y: number }>>(new Map());
  const hasDraggedRef = useRef(false);

  // Connect Mode
  const [isConnectMode, setIsConnectMode] = useState(false);
  const [connectSourceId, setConnectSourceId] = useState<string | null>(null);
  const [selectedConnectionId, setSelectedConnectionId] = useState<string | null>(null);

  // First Layer Connections Filter State
  const [firstLayerOnly, setFirstLayerOnly] = useState(false);
  const [filterMyPonies, setFilterMyPonies] = useState(false);

  useEffect(() => {
    if (!adminSettings.allowMyPoniesSort && filterMyPonies) {
      setFilterMyPonies(false);
    }
  }, [adminSettings.allowMyPoniesSort, filterMyPonies]);

  const mainPonyId = useMemo(() => {
    if (!firstLayerOnly) return null;
    return getUserMainPony(ponies, currentUserId)?.id || null;
  }, [firstLayerOnly, ponies, currentUserId]);

  const friendNodeIds = useMemo(() => {
    if (!firstLayerOnly || !mainPonyId) return new Set<string>();
    const set = new Set<string>();
    set.add(mainPonyId);
    connections.forEach(c => {
      if (c.source === mainPonyId) set.add(c.target);
      if (c.target === mainPonyId) set.add(c.source);
    });
    return set;
  }, [firstLayerOnly, mainPonyId, connections]);

  const visiblePonies = useMemo(() => {
    if (!firstLayerOnly && !filterMyPonies) {
      return ponies;
    }
    return ponies.filter(p => {
      const isOwned = Boolean(currentUserId && p.ownerId === currentUserId);
      const isFriend = Boolean(mainPonyId && friendNodeIds.has(p.id));

      if (firstLayerOnly && filterMyPonies) {
        return isOwned || isFriend;
      } else if (firstLayerOnly) {
        return isFriend;
      } else if (filterMyPonies) {
        return isOwned;
      }
      return true;
    });
  }, [ponies, firstLayerOnly, filterMyPonies, currentUserId, mainPonyId, friendNodeIds]);

  const visiblePonyIds = useMemo(() => new Set(visiblePonies.map(p => p.id)), [visiblePonies]);

  const visibleConnections = useMemo(() => {
    return connections.filter(c => {
      if (!visiblePonyIds.has(c.source) || !visiblePonyIds.has(c.target)) {
        return false;
      }

      if (!firstLayerOnly && !filterMyPonies) {
        return true;
      }

      const sourcePony = nodeMap.get(c.source);
      const targetPony = nodeMap.get(c.target);

      const isBetweenOwned = Boolean(
        currentUserId &&
        sourcePony?.ownerId === currentUserId &&
        targetPony?.ownerId === currentUserId
      );

      const isMainPonyFriendConn = Boolean(
        mainPonyId && (c.source === mainPonyId || c.target === mainPonyId)
      );

      if (firstLayerOnly && filterMyPonies) {
        return isBetweenOwned || isMainPonyFriendConn;
      } else if (firstLayerOnly) {
        return isMainPonyFriendConn;
      } else if (filterMyPonies) {
        return isBetweenOwned;
      }
      return true;
    });
  }, [connections, visiblePonyIds, firstLayerOnly, filterMyPonies, currentUserId, mainPonyId, nodeMap]);

  // Right-Click Context Menu
  const [contextMenu, setContextMenu] = useState<ContextMenuState>({
    visible: false,
    x: 0,
    y: 0,
    ponyId: null,
    canvasX: 450,
    canvasY: 300,
  });

  const poniesRef = useRef(ponies);
  poniesRef.current = ponies;

  const getViewportSize = useCallback(() => {
    const el = containerRef.current || svgRef.current;
    if (!el) return { width: 0, height: 0 };
    const rect = el.getBoundingClientRect();
    return {
      width: rect.width || containerRef.current?.clientWidth || 0,
      height: rect.height || containerRef.current?.clientHeight || 0,
    };
  }, []);

  const applyWorldTransform = useCallback((next: { x: number; y: number; scale: number }) => {
    transformRef.current = next;
    if (worldGroupRef.current) {
      worldGroupRef.current.setAttribute(
        'transform',
        `translate(${next.x}, ${next.y}) scale(${next.scale})`
      );
    }
  }, []);

  const cancelTransformAnimation = useCallback(() => {
    if (animationFrameRef.current !== null) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }
  }, []);

  const startSmoothTransformTo = useCallback((target: { x: number; y: number; scale: number }) => {
    targetTransformRef.current = target;
    cancelTransformAnimation();

    const animate = () => {
      const prev = transformRef.current;
      const goal = targetTransformRef.current;
      const dx = goal.x - prev.x;
      const dy = goal.y - prev.y;
      const ds = goal.scale - prev.scale;

      if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5 && Math.abs(ds) < 0.005) {
        applyWorldTransform(goal);
        animationFrameRef.current = null;
        return;
      }

      applyWorldTransform({
        x: prev.x + dx * 0.25,
        y: prev.y + dy * 0.25,
        scale: prev.scale + ds * 0.25,
      });
      animationFrameRef.current = requestAnimationFrame(animate);
    };

    animationFrameRef.current = requestAnimationFrame(animate);
  }, [applyWorldTransform, cancelTransformAnimation]);

  useEffect(() => {
    return () => cancelTransformAnimation();
  }, [cancelTransformAnimation]);

  // Sync external selectedPonyId & centerTrigger in viewport without re-centering on love pulses
  useEffect(() => {
    if (selectedPonyId) {
      setSelectedPonyIds(new Set([selectedPonyId]));
      const targetPony = poniesRef.current.find(p => p.id === selectedPonyId);
      const { width, height } = getViewportSize();
      if (targetPony && width > 0 && height > 0) {
        const coords = localDragPositionsRef.current[targetPony.id] || localViewPositionsRef.current[targetPony.id] || { x: targetPony.x, y: targetPony.y };
        const scale = transformRef.current.scale || 1;
        startSmoothTransformTo({
          scale,
          x: width / 2 - coords.x * scale,
          y: height / 2 - coords.y * scale,
        });
      }
    } else {
      setSelectedPonyIds(new Set());
    }
  }, [selectedPonyId, centerTrigger, getViewportSize, startSmoothTransformTo]);

  // Close context menu on global click
  useEffect(() => {
    if (!contextMenu.visible) return;
    const handleGlobalClick = () => {
      setContextMenu(prev => ({ ...prev, visible: false }));
    };
    window.addEventListener('click', handleGlobalClick);
    return () => window.removeEventListener('click', handleGlobalClick);
  }, [contextMenu.visible]);

  // Center view on initial mount only
  const handleResetView = useCallback(() => {
    const { width, height } = getViewportSize();
    if (width <= 0 || height <= 0) return;
    const next = {
      x: width / 2 - 450,
      y: height / 2 - 300,
      scale: 0.95,
    };
    cancelTransformAnimation();
    targetTransformRef.current = next;
    applyWorldTransform(next);
  }, [getViewportSize, applyWorldTransform, cancelTransformAnimation]);

  useEffect(() => {
    handleResetView();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Precompute active directed love flow beams
  const visibleFlowBeams = useMemo(() => {
    const beams: { fromId: string; toId: string; sIdx: number }[] = [];
    for (let i = 0; i < visiblePonies.length; i++) {
      const pony = visiblePonies[i];
      const splits = getNormalizedPonySplits(pony, statuses, connections);
      for (let sIdx = 0; sIdx < splits.length; sIdx++) {
        const split = splits[sIdx];
        if (!visiblePonyIds.has(split.recipientId)) continue;
        if (firstLayerOnly && friendNodeIds && !friendNodeIds.has(split.recipientId)) continue;
        beams.push({ fromId: pony.id, toId: split.recipientId, sIdx });
      }
    }
    return beams;
  }, [visiblePonies, visiblePonyIds, firstLayerOnly, friendNodeIds, statuses, connections]);

  // Handle Fullscreen state change
  useEffect(() => {
    const handleFsChange = () => {
      setIsFullScreen(!!document.fullscreenElement);
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => document.removeEventListener('fullscreenchange', handleFsChange);
  }, []);

  // Handle Scroll Locking when hovering map
  useEffect(() => {
    if (isHoveringMap || draggingNodeId || isPanning) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }

    return () => {
      document.body.style.overflow = '';
    };
  }, [isHoveringMap, draggingNodeId, isPanning]);

  const toggleFullScreen = () => {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      containerRef.current.requestFullscreen().catch(err => {
        console.error(`Error attempting to enable full-screen mode: ${err.message}`);
      });
    } else {
      document.exitFullscreen();
    }
  };

  // Window-level pointer, touch, and mouse movement and release for responsive dragging & panning on desktop and mobile
  useEffect(() => {
    if (!draggingNodeId && !isPanning) return;

    const handleWindowMove = (clientX: number, clientY: number) => {
      const currentScale = transformRef.current.scale || 1;
      if (isPanning) {
        hasPannedRef.current = true;
        cancelTransformAnimation();
        const nextTransform = {
          x: clientX - panStart.x,
          y: clientY - panStart.y,
          scale: currentScale,
        };
        targetTransformRef.current = nextTransform;
        applyWorldTransform(nextTransform);
      } else if (draggingNodeId) {
        const dist = Math.hypot(clientX - dragStartMouseRef.current.x, clientY - dragStartMouseRef.current.y);
        if (dist > 3) {
          hasDraggedRef.current = true;
        }

        const deltaX = (clientX - dragStartMouseRef.current.x) / currentScale;
        const deltaY = (clientY - dragStartMouseRef.current.y) / currentScale;

        const isGroupDrag = selectedPonyIds.size > 1 && selectedPonyIds.has(draggingNodeId);
        const nextOverrides: Record<string, { x: number; y: number }> = {};

        if (isGroupDrag) {
          selectedPonyIds.forEach((id) => {
            const initPos = initialPositionsRef.current.get(id);
            if (initPos) {
              nextOverrides[id] = {
                x: Math.round(initPos.x + deltaX),
                y: Math.round(initPos.y + deltaY),
              };
            }
          });
        } else {
          const initPos = initialPositionsRef.current.get(draggingNodeId);
          if (initPos) {
            nextOverrides[draggingNodeId] = {
              x: Math.round(initPos.x + deltaX),
              y: Math.round(initPos.y + deltaY),
            };
          }
        }

        localDragPositionsRef.current = nextOverrides;
        setLocalDragPositions(nextOverrides);
      }
    };

    const handleWindowEnd = () => {
      if (isPanning) {
        setIsPanning(false);
        isPanningRef.current = false;
        if (!hasPannedRef.current && !isConnectMode) {
          setSelectedPonyIds(new Set());
          onSelectPony(null);
        }
      }
      if (draggingNodeId) {
        const overrides = localDragPositionsRef.current;
        const overrideKeys = Object.keys(overrides);

        const localOnly: Record<string, { x: number; y: number }> = {};
        overrideKeys.forEach((id) => {
          localOnly[id] = overrides[id];
        });
        if (Object.keys(localOnly).length > 0) {
          setLocalViewPositions((prev) => ({ ...prev, ...localOnly }));
        }

        // Save current pony positions locally as user's custom layout preset
        try {
          const posMap: Record<string, { x: number; y: number }> = {};
          poniesRef.current.forEach((p) => {
            const ov = overrides[p.id] || localViewPositionsRef.current[p.id];
            posMap[p.id] = ov ? { x: ov.x, y: ov.y } : { x: p.x, y: p.y };
          });
          localStorage.setItem('pony_network_custom_layout_positions', JSON.stringify(posMap));
        } catch (e) {}

        if (isAdmin && hasDraggedRef.current && Object.keys(localOnly).length > 0) {
          const updated = poniesRef.current.map((p) => {
            const ov = overrides[p.id];
            return ov ? { ...p, x: ov.x, y: ov.y } : p;
          });
          if (onUpdatePonies) {
            onUpdatePonies(updated);
          }
        } else if (!isAdmin && hasDraggedRef.current) {
          const draggedPony = poniesRef.current.find((p) => p.id === draggingNodeId);
          if (draggedPony && currentUserId && draggedPony.ownerId === currentUserId) {
            const ov = overrides[draggedPony.id];
            if (ov) {
              onUpdatePony({ ...draggedPony, x: ov.x, y: ov.y });
            }
          }
        }

        localDragPositionsRef.current = {};
        setLocalDragPositions({});
        draggingNodeIdRef.current = null;
        setDraggingNodeId(null);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      handleWindowMove(e.clientX, e.clientY);
    };
    const onPointerUp = () => {
      handleWindowEnd();
    };

    const onTouchMove = (e: TouchEvent) => {
      if (e.touches && e.touches.length === 1) {
        if (e.cancelable) e.preventDefault();
        handleWindowMove(e.touches[0].clientX, e.touches[0].clientY);
      }
    };
    const onTouchEnd = () => {
      handleWindowEnd();
    };

    const onMouseMove = (e: MouseEvent) => {
      handleWindowMove(e.clientX, e.clientY);
    };
    const onMouseUp = () => {
      handleWindowEnd();
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    window.addEventListener('touchmove', onTouchMove, { passive: false });
    window.addEventListener('touchend', onTouchEnd);
    window.addEventListener('touchcancel', onTouchEnd);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);

    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('touchcancel', onTouchEnd);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };
  }, [draggingNodeId, isPanning, panStart, selectedPonyIds, isConnectMode, isAdmin, currentUserId, isOwner, onSelectPony, onUpdatePony, onUpdatePonies, applyWorldTransform, cancelTransformAnimation]);

  // Zoom handlers with non-passive wheel listener & mobile pinch-to-zoom
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      cancelTransformAnimation();
      const zoomFactor = e.deltaY < 0 ? 1.1 : 0.9;
      const prev = transformRef.current;
      const newScale = Math.min(2.5, Math.max(0.35, prev.scale * zoomFactor));
      const rect = el.getBoundingClientRect();
      const mouseX = e.clientX - rect.left;
      const mouseY = e.clientY - rect.top;

      const nextTransform = {
        scale: newScale,
        x: mouseX - (mouseX - prev.x) * (newScale / prev.scale),
        y: mouseY - (mouseY - prev.y) * (newScale / prev.scale),
      };
      targetTransformRef.current = nextTransform;
      applyWorldTransform(nextTransform);
    };

    let pinchStartDist: number | null = null;
    let pinchStartScale = 1;
    let pinchStartCenter = { x: 0, y: 0 };
    let pinchStartTransform = { x: 0, y: 0, scale: 1 };

    const handleTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        if (e.cancelable) e.preventDefault();
        cancelTransformAnimation();
        const t1 = e.touches[0];
        const t2 = e.touches[1];
        pinchStartDist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
        pinchStartScale = transformRef.current.scale || 1;
        const rect = el.getBoundingClientRect();
        pinchStartCenter = {
          x: (t1.clientX + t2.clientX) / 2 - rect.left,
          y: (t1.clientY + t2.clientY) / 2 - rect.top,
        };
        pinchStartTransform = { ...transformRef.current };
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (e.touches.length === 2 && pinchStartDist !== null) {
        if (e.cancelable) e.preventDefault();
        const t1 = e.touches[0];
        const t2 = e.touches[1];
        const newDist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
        const ratio = newDist / (pinchStartDist || 1);
        const newScale = Math.min(2.5, Math.max(0.35, pinchStartScale * ratio));

        const rect = el.getBoundingClientRect();
        const currentCenterX = (t1.clientX + t2.clientX) / 2 - rect.left;
        const currentCenterY = (t1.clientY + t2.clientY) / 2 - rect.top;

        const prev = pinchStartTransform;
        const nextTransform = {
          scale: newScale,
          x: currentCenterX - (pinchStartCenter.x - prev.x) * (newScale / prev.scale),
          y: currentCenterY - (pinchStartCenter.y - prev.y) * (newScale / prev.scale),
        };
        targetTransformRef.current = nextTransform;
        applyWorldTransform(nextTransform);
      }
    };

    const handleTouchEnd = (e: TouchEvent) => {
      if (e.touches.length < 2) {
        pinchStartDist = null;
      }
    };

    el.addEventListener('wheel', handleWheel, { passive: false });
    el.addEventListener('touchstart', handleTouchStart, { passive: false });
    el.addEventListener('touchmove', handleTouchMove, { passive: false });
    el.addEventListener('touchend', handleTouchEnd);
    el.addEventListener('touchcancel', handleTouchEnd);

    return () => {
      el.removeEventListener('wheel', handleWheel);
      el.removeEventListener('touchstart', handleTouchStart);
      el.removeEventListener('touchmove', handleTouchMove);
      el.removeEventListener('touchend', handleTouchEnd);
      el.removeEventListener('touchcancel', handleTouchEnd);
    };
  }, [applyWorldTransform, cancelTransformAnimation]);

  const handleZoom = (direction: 'in' | 'out') => {
    const factor = direction === 'in' ? 1.25 : 0.8;
    const prev = transformRef.current;
    const newScale = Math.min(2.5, Math.max(0.35, prev.scale * factor));
    const { width, height } = getViewportSize();
    if (width > 0 && height > 0) {
      const centerX = width / 2;
      const centerY = height / 2;
      cancelTransformAnimation();
      const nextTransform = {
        scale: newScale,
        x: centerX - (centerX - prev.x) * (newScale / prev.scale),
        y: centerY - (centerY - prev.y) * (newScale / prev.scale),
      };
      targetTransformRef.current = nextTransform;
      applyWorldTransform(nextTransform);
    }
  };

  const hasPannedRef = useRef(false);

  // Background Pan Start - ONLY triggered when clicking on empty canvas background!
  const startBackgroundPan = (clientX: number, clientY: number) => {
    setIsPanning(true);
    isPanningRef.current = true;
    hasPannedRef.current = false;
    const start = { x: clientX - transformRef.current.x, y: clientY - transformRef.current.y };
    panStartRef.current = start;
    setPanStart(start);
    setSelectedConnectionId(null);
  };

  const handleCanvasBackgroundPointerDown = (e: React.PointerEvent) => {
    if (e.button === 2) return;
    startBackgroundPan(e.clientX, e.clientY);
  };

  const handleCanvasBackgroundTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 1) {
      const touch = e.touches[0];
      startBackgroundPan(touch.clientX, touch.clientY);
    }
  };

  const handleCanvasBackgroundMouseDown = (e: React.MouseEvent) => {
    if (e.button === 2) return;
    startBackgroundPan(e.clientX, e.clientY);
  };

  // Node Drag Start - Starts node dragging & selection on mobile and desktop, NEVER pans!
  const startNodeDrag = (clientX: number, clientY: number, pony: PonyNode) => {
    setIsPanning(false);
    isPanningRef.current = false;

    // Check if in Connect Mode
    if (isConnectMode) {
      const myPonyId = currentUserPonyId || userPony?.id;
      if (myPonyId && myPonyId !== pony.id) {
        onCreateConnection(myPonyId, pony.id, 'friendship');
      }
      setIsConnectMode(false);
      setConnectSourceId(null);
      return;
    }

    // Allow local dragging when layout is not locked (only owners/admins persist to Firebase)
    if (!isLayoutLocked) {
      draggingNodeIdRef.current = pony.id;
      setDraggingNodeId(pony.id);
    }
    dragStartMouseRef.current = { x: clientX, y: clientY };
    hasDraggedRef.current = false;

    // Snapshot current visible positions of all ponies
    const posMap = new Map<string, { x: number; y: number }>();
    poniesRef.current.forEach((p) => {
      const coords = localDragPositionsRef.current[p.id] || localViewPositionsRef.current[p.id] || { x: p.x, y: p.y };
      posMap.set(p.id, coords);
    });
    initialPositionsRef.current = posMap;

    // Single Selection: Always select the clicked node
    setSelectedPonyIds(new Set([pony.id]));
    onSelectPony(pony.id);
  };

  const handleNodePointerDown = (e: React.PointerEvent, pony: PonyNode) => {
    if (e.button === 2) return; // Right-click handled by context menu
    e.stopPropagation();
    startNodeDrag(e.clientX, e.clientY, pony);
  };

  const handleNodeTouchStart = (e: React.TouchEvent, pony: PonyNode) => {
    if (e.touches.length === 1) {
      e.stopPropagation();
      const touch = e.touches[0];
      startNodeDrag(touch.clientX, touch.clientY, pony);
    }
  };

  const handleNodeMouseDown = (e: React.MouseEvent, pony: PonyNode) => {
    if (e.button === 2) return; // Right-click handled by context menu
    e.stopPropagation(); // CRITICAL: Stop event from bubbling to background pan handler!
    e.preventDefault();
    startNodeDrag(e.clientX, e.clientY, pony);
  };

  // Node Click (Mouse Up without drag)
  const handleNodeClick = (e: React.MouseEvent, pony: PonyNode) => {
    if (e.button === 2) return;
    e.stopPropagation();

    if (hasDraggedRef.current) return;
    if (isConnectMode) return;

    setSelectedPonyIds(new Set([pony.id]));
    onSelectPony(pony.id);
  };

  // Right Click on Node
  const handleNodeContextMenu = (e: React.MouseEvent, pony: PonyNode) => {
    e.preventDefault();
    e.stopPropagation();

    if (hasDraggedRef.current || draggingNodeId) return;

    if (containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      const t = transformRef.current;
      const canvasX = (e.clientX - rect.left - t.x) / t.scale;
      const canvasY = (e.clientY - rect.top - t.y) / t.scale;

      setContextMenu({
        visible: true,
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
        ponyId: pony.id,
        canvasX: Math.round(canvasX),
        canvasY: Math.round(canvasY),
      });
      onSelectPony(pony.id);
      setSelectedPonyIds(new Set([pony.id]));
    }
  };

  // Right Click on Canvas Background
  const handleCanvasContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    if (containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      const t = transformRef.current;
      const canvasX = (e.clientX - rect.left - t.x) / t.scale;
      const canvasY = (e.clientY - rect.top - t.y) / t.scale;

      setContextMenu({
        visible: true,
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
        ponyId: null,
        canvasX: Math.round(canvasX),
        canvasY: Math.round(canvasY),
      });
    }
  };

  const getPonyCoords = useCallback(
    (pony: PonyNode) => localDragPositions[pony.id] || localViewPositions[pony.id] || { x: pony.x, y: pony.y },
    [localDragPositions, localViewPositions]
  );

  const centerCameraOnPony = useCallback((targetPony: PonyNode | null | undefined) => {
    const { width, height } = getViewportSize();
    if (!targetPony || width <= 0 || height <= 0) return;
    const scale = transformRef.current.scale || 1;
    const coords = getPonyCoords(targetPony);
    startSmoothTransformTo({
      scale,
      x: width / 2 - coords.x * scale,
      y: height / 2 - coords.y * scale,
    });
  }, [getViewportSize, getPonyCoords, startSmoothTransformTo]);

  const handleCenterOnMainOrTopPony = useCallback(() => {
    if (ponies.length === 0) return;

    // 1. Selected pony first
    const activeSelectedId =
      selectedPonyId || (selectedPonyIds.size > 0 ? Array.from(selectedPonyIds)[0] : null);
    let targetPony: PonyNode | null | undefined = activeSelectedId
      ? nodeMap.get(activeSelectedId) || null
      : null;

    // 2. Otherwise user's owned main pony
    if (!targetPony) {
      if (isSimulatingNonAdmin && currentUserPonyId) {
        targetPony = nodeMap.get(currentUserPonyId) || null;
      } else if (currentUserId) {
        targetPony = getUserMainPony(ponies, currentUserId) || null;
      }
    }

    // 3. Otherwise highest ranking pony
    if (!targetPony) {
      const pool = visiblePonies.length > 0 ? visiblePonies : ponies;
      targetPony =
        sortPonies(pool, 'dailyReceived_desc', connections, statuses, targetDate)[0] || pool[0];
    }

    centerCameraOnPony(targetPony);
  }, [
    ponies,
    selectedPonyId,
    selectedPonyIds,
    nodeMap,
    isSimulatingNonAdmin,
    currentUserPonyId,
    currentUserId,
    visiblePonies,
    connections,
    statuses,
    targetDate,
    centerCameraOnPony,
  ]);

  const contextPony = contextMenu.ponyId ? nodeMap.get(contextMenu.ponyId) : undefined;
  const selectedConnection = selectedConnectionId ? connections.find(c => c.id === selectedConnectionId) : undefined;
  const singleSelectedPony = selectedPonyIds.size === 1 ? ponies.find(p => selectedPonyIds.has(p.id)) : null;

  const flowBeamGeometries = useMemo<FlowBeamGeometry[]>(() => {
    const out: FlowBeamGeometry[] = [];
    for (let i = 0; i < visibleFlowBeams.length; i++) {
      const { fromId, toId, sIdx } = visibleFlowBeams[i];
      const pony = nodeMap.get(fromId);
      const recipientPony = nodeMap.get(toId);
      if (!pony || !recipientPony) continue;
      const fromPos = getPonyCoords(pony);
      const toPos = getPonyCoords(recipientPony);
      const distance = Math.hypot(toPos.x - fromPos.x, toPos.y - fromPos.y);
      out.push({
        key: `${fromId}-${toId}-${sIdx}`,
        fromX: fromPos.x,
        fromY: fromPos.y,
        toX: toPos.x,
        toY: toPos.y,
        distance,
        sIdx,
      });
    }
    return out;
  }, [visibleFlowBeams, nodeMap, getPonyCoords]);

  // Calculate flow and recipient stats including cumulative love received per pony
  const flowStats = useMemo(() => {
    return calculateLoveFlowStats(ponies, targetDate, statuses, connections, livePulseTick);
  }, [ponies, targetDate, statuses, connections, livePulseTick]);

  const receivedLoveMap = useMemo(() => {
    const map = new Map<string, { totalReceived: number; dailyReceived: number }>();
    flowStats.forEach(stat => {
      map.set(stat.pony.id, {
        totalReceived: getPonyTotalOverallLove(stat.pony),
        dailyReceived: stat.dailyReceived,
      });
    });
    return map;
  }, [flowStats]);

  // Determine maximum received love across network for relative hierarchy scaling
  const maxReceivedLove = useMemo(() => {
    let max = 0;
    flowStats.forEach(s => {
      const val = getPonyTotalOverallLove(s.pony);
      if (val > max) max = val;
    });
    return max;
  }, [flowStats]);

  // Arrange points into different network layouts:
  // - hierarchy: Ranked by love received (apex/core)
  // - circular: Arranged around an enchanted perimeter circle
  // - web: Connected spiderweb layout around central high-flow hubs
  // - grid: Clean symmetrical alignment
  // - firstLayer: Radial direct connections around focal pony
  const handleArrangeLayout = useCallback((layoutType: 'hierarchy' | 'circular' | 'web' | 'grid' | 'firstLayer' | 'custom') => {
    if (ponies.length === 0) return;

    const centerX = 450;
    const centerY = 300;
    let updatedPonies: PonyNode[] = [];

    if (layoutType === 'custom') {
      let savedPosMap: Record<string, { x: number; y: number }> = {};
      try {
        const saved = localStorage.getItem('pony_network_custom_layout_positions');
        if (saved) savedPosMap = JSON.parse(saved);
      } catch (e) {}

      updatedPonies = ponies.map((p) => {
        const savedPos = savedPosMap[p.id];
        if (savedPos && typeof savedPos.x === 'number' && typeof savedPos.y === 'number') {
          return { ...p, x: savedPos.x, y: savedPos.y };
        }
        return p;
      });
    } else {
      // Sort ponies descending by total love received (most love received = apex/core)
      const sorted = [...ponies].sort((a, b) => {
        const recA = receivedLoveMap.get(a.id)?.totalReceived || 0;
        const recB = receivedLoveMap.get(b.id)?.totalReceived || 0;
        if (recB !== recA) return recB - recA;
        return (b.loveRatePerDay || 0) - (a.loveRatePerDay || 0);
      });

      if (sorted.length === 1) {
        updatedPonies = [{ ...sorted[0], x: centerX, y: centerY }];
      } else if (layoutType === 'firstLayer') {
      const focalId = getUserMainPony(ponies, currentUserId)?.id || sorted[0]?.id;
      const focalPony = sorted.find(p => p.id === focalId) || sorted[0];
      const neighbors = sorted.filter(p => {
        if (p.id === focalPony.id) return false;
        return connections.some(c => (c.source === focalPony.id && c.target === p.id) || (c.target === focalPony.id && c.source === p.id));
      });
      const nonNeighbors = sorted.filter(p => p.id !== focalPony.id && !neighbors.some(n => n.id === p.id));

      const radius = Math.min(260, Math.max(160, neighbors.length * 35));
      const neighborPositions = neighbors.map((p, idx) => {
        const angle = (idx / Math.max(1, neighbors.length)) * 2 * Math.PI - Math.PI / 2;
        return {
          ...p,
          x: Math.round(centerX + Math.cos(angle) * radius),
          y: Math.round(centerY + Math.sin(angle) * radius),
        };
      });

      const outerRadius = radius + 150;
      const nonNeighborPositions = nonNeighbors.map((p, idx) => {
        const angle = (idx / Math.max(1, nonNeighbors.length)) * 2 * Math.PI - Math.PI / 4;
        return {
          ...p,
          x: Math.round(centerX + Math.cos(angle) * outerRadius),
          y: Math.round(centerY + Math.sin(angle) * outerRadius),
        };
      });

      updatedPonies = [
        { ...focalPony, x: centerX, y: centerY },
        ...neighborPositions,
        ...nonNeighborPositions,
      ];
    } else if (layoutType === 'circular') {
      // Circular Orbit: Symmetrical ring
      const radius = sorted.length <= 6 ? 180 : sorted.length <= 12 ? 230 : 280;
      updatedPonies = sorted.map((p, idx) => {
        const angle = (idx / sorted.length) * 2 * Math.PI - Math.PI / 2;
        return {
          ...p,
          x: Math.round(centerX + Math.cos(angle) * radius),
          y: Math.round(centerY + Math.sin(angle) * radius),
        };
      });
    } else if (layoutType === 'web') {
      // Spiderweb / Concentric Hub Layout:
      // Center hub = top pony, with radiating concentric rings
      const hub = sorted[0];
      const rest = sorted.slice(1);
      const innerCount = Math.min(6, rest.length);
      const outerCount = rest.length - innerCount;

      const innerRing = rest.slice(0, innerCount).map((p, idx) => {
        const angle = (idx / innerCount) * 2 * Math.PI - Math.PI / 2;
        return {
          ...p,
          x: Math.round(centerX + Math.cos(angle) * 160),
          y: Math.round(centerY + Math.sin(angle) * 160),
        };
      });

      const outerRing = rest.slice(innerCount).map((p, idx) => {
        const angle = (idx / Math.max(1, outerCount)) * 2 * Math.PI - Math.PI / 4;
        return {
          ...p,
          x: Math.round(centerX + Math.cos(angle) * 290),
          y: Math.round(centerY + Math.sin(angle) * 290),
        };
      });

      updatedPonies = [{ ...hub, x: centerX, y: centerY }, ...innerRing, ...outerRing];
    } else if (layoutType === 'grid') {
      // Symmetrical Matrix Grid
      const cols = Math.ceil(Math.sqrt(sorted.length));
      const colSpacing = 160;
      const rowSpacing = 140;
      const startX = centerX - ((cols - 1) * colSpacing) / 2;
      const rows = Math.ceil(sorted.length / cols);
      const startY = centerY - ((rows - 1) * rowSpacing) / 2;

      updatedPonies = sorted.map((p, idx) => {
        const col = idx % cols;
        const row = Math.floor(idx / cols);
        return {
          ...p,
          x: Math.round(startX + col * colSpacing),
          y: Math.round(startY + row * rowSpacing),
        };
      });
    } else {
      // 'hierarchy': Pyramid or Tiered Orbits
      if (sorted.length <= 4) {
        updatedPonies = sorted.map((p, idx) => {
          if (idx === 0) return { ...p, x: centerX, y: centerY - 140 };
          const subCount = sorted.length - 1;
          const spacing = 220;
          const startX = centerX - ((subCount - 1) * spacing) / 2;
          return {
            ...p,
            x: Math.round(startX + (idx - 1) * spacing),
            y: centerY + 100,
          };
        });
      } else {
        const coreCount = Math.min(2, Math.ceil(sorted.length * 0.25));
        const midCount = Math.min(6, Math.ceil(sorted.length * 0.5));

        updatedPonies = sorted.map((p, idx) => {
          if (idx < coreCount) {
            if (coreCount === 1) return { ...p, x: centerX, y: centerY };
            const angle = (idx / coreCount) * 2 * Math.PI - Math.PI / 2;
            return {
              ...p,
              x: Math.round(centerX + Math.cos(angle) * 75),
              y: Math.round(centerY + Math.sin(angle) * 75),
            };
          } else if (idx < coreCount + midCount) {
            const midIdx = idx - coreCount;
            const angle = (midIdx / midCount) * 2 * Math.PI - Math.PI / 2;
            return {
              ...p,
              x: Math.round(centerX + Math.cos(angle) * 210),
              y: Math.round(centerY + Math.sin(angle) * 210),
            };
          } else {
            const outerIdx = idx - (coreCount + midCount);
            const outerCount = sorted.length - (coreCount + midCount);
            const angle = (outerIdx / outerCount) * 2 * Math.PI - Math.PI / 4;
            return {
              ...p,
              x: Math.round(centerX + Math.cos(angle) * 330),
              y: Math.round(centerY + Math.sin(angle) * 330),
            };
          }
        });
      }
    }
  }

    const viewMap: Record<string, { x: number; y: number }> = {};
    const posMap: Record<string, { x: number; y: number }> = {};
    updatedPonies.forEach(p => {
      viewMap[p.id] = { x: p.x, y: p.y };
      posMap[p.id] = { x: p.x, y: p.y };
    });
    setLocalViewPositions(viewMap);

    try {
      localStorage.setItem('pony_network_custom_layout_positions', JSON.stringify(posMap));
    } catch (e) {}

    // Auto-center view to fit newly organized layout
    const { width, height } = getViewportSize();
    const nextLayoutTransform = {
      x: (width || 900) / 2 - centerX,
      y: (height || 600) / 2 - centerY,
      scale: 0.95,
    };
    cancelTransformAnimation();
    targetTransformRef.current = nextLayoutTransform;
    applyWorldTransform(nextLayoutTransform);
    setIsOrderDropdownOpen(false);
  }, [ponies, isAdmin, currentUserId, connections, receivedLoveMap, onUpdatePonies, onUpdatePony, getViewportSize, applyWorldTransform, cancelTransformAnimation]);

  const isMatch = (pony: PonyNode) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.trim().toLowerCase();
    const customMatches = Object.entries(pony.customData || {}).some(
      ([k, v]) => (k || '').toLowerCase().includes(q) || String(v || '').toLowerCase().includes(q)
    );
    return (
      (pony.name || '').toLowerCase().includes(q) ||
      (pony.species || '').toLowerCase().includes(q) ||
      (pony.element || '').toLowerCase().includes(q) ||
      (pony.location || '').toLowerCase().includes(q) ||
      (pony.notes || '').toLowerCase().includes(q) ||
      (pony.ownerName || '').toLowerCase().includes(q) ||
      customMatches
    );
  };

  const getConnectionColor = (type: ConnectionType) => {
    switch (type) {
      case 'love-channel': return theme.loveChannelColor || '#f43f5e';
      case 'sisterhood': return theme.sisterhoodColor || '#eab308';
      case 'magical-resonance': return theme.magicalResonanceColor || '#c084fc';
      case 'hive-nexus': return theme.hiveNexusColor || '#10b981';
      case 'friendship': default: return theme.friendshipColor || theme.connectionLineColor || '#06b6d4';
    }
  };

  const effectiveBorderColor = theme.transparentAllBorders ? 'transparent' : theme.borderColor;
  const effectiveMapBorderColor = (theme.transparentAllBorders || theme.transparentMapBorder) ? 'transparent' : theme.borderColor;

  return (
    <div 
      ref={containerRef}
      onMouseEnter={() => setIsHoveringMap(true)}
      onMouseLeave={() => setIsHoveringMap(false)}
      className={`relative w-full flex-1 min-h-0 sm:flex-none sm:h-[600px] lg:h-[650px] rounded-none sm:rounded-2xl border-x-0 border-b-0 sm:border overflow-hidden shadow-2xl select-none touch-none ${
        isConnectMode ? 'cursor-crosshair' : ''
      } ${isFullScreen ? '!rounded-none !border-0 !h-screen !w-screen' : ''}`}
      style={{
        touchAction: 'none',
        backgroundColor: theme.bgColor,
        borderColor: effectiveMapBorderColor,
        backgroundImage: `
          radial-gradient(circle at 50% 50%, rgba(168, 85, 247, 0.08) 0%, transparent 60%),
          linear-gradient(to right, rgba(255, 255, 255, 0.02) 1px, transparent 1px),
          linear-gradient(to bottom, rgba(255, 255, 255, 0.02) 1px, transparent 1px)
        `,
        backgroundSize: '100% 100%, 40px 40px, 40px 40px',
      }}
      onContextMenu={handleCanvasContextMenu}
    >
      {/* Top Left Active Filter Chips */}
      {(firstLayerOnly || filterMyPonies) && (
        <div className="absolute top-12 left-2 sm:top-4 sm:left-4 z-20 flex items-center gap-1.5 sm:gap-2">
          {firstLayerOnly && (
            <button
              onClick={() => setFirstLayerOnly(false)}
              className="flex items-center gap-1 px-2 py-1 sm:px-2.5 sm:py-1.5 rounded-xl text-[11px] sm:text-xs font-bold shadow-md transition-all border cursor-pointer"
              style={{ backgroundColor: theme.buttonColor, color: theme.buttonTextColor, borderColor: effectiveBorderColor }}
              title="Showing Friends view. Click to show full network."
            >
              <span>Friends</span>
              <span className="font-normal ml-0.5">✕</span>
            </button>
          )}
          {filterMyPonies && (
            <button
              onClick={() => setFilterMyPonies(false)}
              className="flex items-center gap-1 px-2 py-1 sm:px-2.5 sm:py-1.5 rounded-xl text-[11px] sm:text-xs font-bold shadow-md transition-all border cursor-pointer"
              style={{ backgroundColor: theme.buttonColor, color: theme.buttonTextColor, borderColor: effectiveBorderColor }}
              title="Showing My Ponies view. Click to show full network."
            >
              <span>My Ponies</span>
              <span className="font-normal ml-0.5">✕</span>
            </button>
          )}
        </div>
      )}

      {/* Top Right Controls: Order By Dropdown, Zoom/Center/Fullscreen buttons, Connection Style Toggle, and Add Pony button */}
      <div 
        className="absolute top-2 right-2 sm:top-4 sm:right-4 z-20 flex flex-nowrap items-center gap-1 sm:gap-2 p-1 sm:p-1.5 rounded-2xl border shadow-2xl theme-border-hover max-w-[calc(100vw-16px)]"
        style={{ backgroundColor: theme.bgColor, borderColor: effectiveBorderColor }}
      >
        {/* Single Ordering Button with dropdown options (icon only) */}
        <div className="relative shrink-0">
          <button
            onClick={() => setIsOrderDropdownOpen(!isOrderDropdownOpen)}
            disabled={ponies.length === 0}
            className="flex items-center gap-0.5 sm:gap-1 p-1.5 sm:p-2 rounded-xl font-semibold border text-xs shadow-md transition-all disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            style={{
              backgroundColor: theme.buttonColor,
              color: theme.buttonTextColor,
              borderColor: effectiveBorderColor
            }}
            title="Order points into Hierarchy, Circular, Matrix, Grid, or Friends layout"
          >
            <LayoutGrid className="w-3.5 h-3.5" style={{ color: theme.buttonTextColor }} />
            <ChevronDown className="w-3 h-3" style={{ color: theme.buttonTextColor }} />
          </button>

          {isOrderDropdownOpen && (
            <div 
              className="absolute left-0 mt-1.5 w-40 max-w-[calc(100vw-24px)] border rounded-xl shadow-2xl py-1 text-xs z-50 animate-in fade-in zoom-in-95"
              style={{ backgroundColor: theme.bgColor, borderColor: effectiveBorderColor }}
              onClick={(e) => e.stopPropagation()}
            >
              <button
                onClick={() => handleArrangeLayout('custom')}
                className="w-full text-left px-3 py-2 hover:bg-white/10 font-medium transition-colors cursor-pointer"
                style={{ color: theme.textColor }}
              >
                Custom Layout
              </button>
              <button
                onClick={() => handleArrangeLayout('hierarchy')}
                className="w-full text-left px-3 py-2 hover:bg-white/10 font-medium transition-colors cursor-pointer"
                style={{ color: theme.textColor }}
              >
                Hierarchy
              </button>
              <button
                onClick={() => handleArrangeLayout('circular')}
                className="w-full text-left px-3 py-2 hover:bg-white/10 font-medium transition-colors cursor-pointer"
                style={{ color: theme.textColor }}
              >
                Circular
              </button>
              <button
                onClick={() => handleArrangeLayout('web')}
                className="w-full text-left px-3 py-2 hover:bg-white/10 font-medium transition-colors cursor-pointer"
                style={{ color: theme.textColor }}
              >
                Matrix
              </button>
              <button
                onClick={() => handleArrangeLayout('grid')}
                className="w-full text-left px-3 py-2 hover:bg-white/10 font-medium transition-colors cursor-pointer"
                style={{ color: theme.textColor }}
              >
                Grid
              </button>
              {adminSettings.allowMyPoniesSort && (
                <button
                  onClick={() => {
                    setFilterMyPonies(prev => !prev);
                    setIsOrderDropdownOpen(false);
                  }}
                  className={`w-full text-left px-3 py-2 hover:bg-white/10 font-medium transition-colors flex items-center justify-between cursor-pointer ${
                    filterMyPonies ? 'font-bold' : ''
                  }`}
                  style={{ color: theme.textColor }}
                >
                  <span>My Ponies</span>
                  {filterMyPonies && <Check className="w-3.5 h-3.5" style={{ color: theme.buttonColor }} />}
                </button>
              )}
              <button
                onClick={() => {
                  setFirstLayerOnly(prev => !prev);
                  if (!firstLayerOnly) handleArrangeLayout('firstLayer');
                  setIsOrderDropdownOpen(false);
                }}
                className={`w-full text-left px-3 py-2 hover:bg-white/10 font-medium transition-colors flex items-center justify-between cursor-pointer ${
                  firstLayerOnly ? 'font-bold' : ''
                }`}
                style={{ color: theme.textColor }}
              >
                <span>Friends</span>
                {firstLayerOnly && <Check className="w-3.5 h-3.5" style={{ color: theme.buttonColor }} />}
              </button>
            </div>
          )}
        </div>

        <div className="hidden sm:block h-4 w-[1px] shrink-0" style={{ backgroundColor: theme.transparentAllBorders ? 'transparent' : theme.borderColor }} />

        {/* Connection visualization toggle button: direct lines (/) vs full circle (O) */}
        <button
          onClick={() => setConnectionStyle(prev => prev === 'lines' ? 'circle' : 'lines')}
          className="w-6 h-6 sm:w-7 sm:h-7 flex items-center justify-center rounded-xl font-mono text-xs font-bold border transition-all cursor-pointer hover:opacity-90 shadow-md shrink-0"
          style={{ 
            backgroundColor: theme.buttonColor, 
            color: theme.buttonTextColor, 
            borderColor: theme.transparentAllBorders ? 'transparent' : theme.borderColor 
          }}
          title={connectionStyle === 'lines' ? 'Current: Direct Lines (/). Click for Full Circle (O)' : 'Current: Full Circle (O). Click for Direct Lines (/)'}
        >
          {connectionStyle === 'lines' ? '/' : 'O'}
        </button>

        <div className="hidden sm:block h-4 w-[1px] shrink-0" style={{ backgroundColor: theme.transparentAllBorders ? 'transparent' : theme.borderColor }} />

        {/* Viewport Zoom Controls */}
        <button
          onClick={() => handleZoom('in')}
          className="p-1 sm:p-1.5 rounded-xl border transition-all cursor-pointer hover:opacity-90 shadow-md shrink-0"
          style={{ 
            backgroundColor: theme.buttonColor, 
            color: theme.buttonTextColor, 
            borderColor: theme.transparentAllBorders ? 'transparent' : theme.borderColor 
          }}
          title="Zoom In"
        >
          <ZoomIn className="w-3.5 h-3.5" style={{ color: theme.buttonTextColor }} />
        </button>
        <button
          onClick={() => handleZoom('out')}
          className="p-1 sm:p-1.5 rounded-xl border transition-all cursor-pointer hover:opacity-90 shadow-md shrink-0"
          style={{ 
            backgroundColor: theme.buttonColor, 
            color: theme.buttonTextColor, 
            borderColor: theme.transparentAllBorders ? 'transparent' : theme.borderColor 
          }}
          title="Zoom Out"
        >
          <ZoomOut className="w-3.5 h-3.5" style={{ color: theme.buttonTextColor }} />
        </button>
        <button
          onClick={handleCenterOnMainOrTopPony}
          disabled={ponies.length === 0}
          className="p-1 sm:p-1.5 rounded-xl border transition-all cursor-pointer hover:opacity-90 shadow-md disabled:opacity-40 disabled:cursor-not-allowed shrink-0"
          style={{ 
            backgroundColor: theme.buttonColor, 
            color: theme.buttonTextColor, 
            borderColor: theme.transparentAllBorders ? 'transparent' : theme.borderColor 
          }}
          title="Center on Selected, Main, or Highest Ranked Pony"
          aria-label="Center network on selected, main, or top pony"
        >
          <LocateFixed className="w-3.5 h-3.5" style={{ color: theme.buttonTextColor }} />
        </button>
        <div className="hidden sm:block h-4 w-[1px] shrink-0" style={{ backgroundColor: theme.transparentAllBorders ? 'transparent' : theme.borderColor }} />

        {/* Full Screen Toggle */}
        <button
          onClick={toggleFullScreen}
          className="p-1 sm:p-1.5 rounded-xl border transition-all cursor-pointer hover:opacity-90 shadow-md shrink-0"
          style={{ 
            backgroundColor: theme.buttonColor, 
            color: theme.buttonTextColor, 
            borderColor: theme.transparentAllBorders ? 'transparent' : theme.borderColor 
          }}
          title={isFullScreen ? 'Exit Full Screen' : 'Enter Full Screen'}
        >
          <Maximize2 className="w-3.5 h-3.5" style={{ color: theme.buttonTextColor }} />
        </button>

        {canAddPony && (
          <>
            <div className="hidden sm:block h-4 w-[1px] shrink-0" style={{ backgroundColor: theme.transparentAllBorders ? 'transparent' : theme.borderColor }} />

            {/* Add Pony Button */}
            <button
              onClick={() => onOpenAddModal()}
              className="flex items-center gap-1 sm:gap-1.5 px-2 py-1 sm:px-3.5 sm:py-1.5 rounded-xl font-bold text-[11px] sm:text-xs shadow-lg border transition-all cursor-pointer whitespace-nowrap shrink-0"
              style={{ 
                backgroundColor: theme.buttonColor, 
                color: theme.buttonTextColor, 
                borderColor: theme.transparentAllBorders ? 'transparent' : theme.borderColor 
              }}
            >
              <Plus className="w-3.5 h-3.5 shrink-0" style={{ color: theme.buttonTextColor }} />
              <span>Add Pony</span>
            </button>
          </>
        )}
      </div>

      {/* Connect Mode Banner */}
      {isConnectMode && (
        <div
          className={`absolute top-16 left-1/2 -translate-x-1/2 z-20 text-xs px-4 py-2 rounded-full border shadow-xl flex items-center gap-2 ${liveFlowAnimationsEnabled ? 'animate-bounce' : ''}`}
          style={{
            backgroundColor: theme.buttonColor,
            color: theme.buttonTextColor,
            borderColor: effectiveBorderColor,
          }}
        >
          <Sparkles className="w-4 h-4 opacity-90" />
          <span>
            {userPony
              ? `Connecting to "${userPony.name}" — Click any pony to connect directly!`
              : 'Click any pony to connect directly to your pony'}
          </span>
          <button 
            onClick={() => {
              setIsConnectMode(false);
              setConnectSourceId(null);
            }}
            className="ml-2 opacity-90 hover:opacity-100 underline font-semibold cursor-pointer"
          >
            Cancel
          </button>
        </div>
      )}

      {/* Empty State Banner */}
      {ponies.length === 0 && (
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center pointer-events-none p-6 text-center">
          <h3 className="text-lg font-bold mb-4" style={{ color: theme.textColor }}>Pony Network</h3>
          {canAddPony && (
            <button
              onClick={() => onOpenAddModal()}
              className="pointer-events-auto flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-xs border shadow-lg transition-all cursor-pointer"
              style={{
                backgroundColor: theme.buttonColor,
                color: theme.buttonTextColor,
                borderColor: effectiveBorderColor,
              }}
            >
              <Plus className="w-4 h-4" />
              Add Pony
            </button>
          )}
        </div>
      )}

      {/* MAIN SVG CANVAS WORLD */}
      <svg
        ref={svgRef}
        className="absolute inset-0 w-full h-full block"
        style={{ touchAction: 'none' }}
      >
        <defs>
          {Array.from({ length: 17 }, (_, i) => 30 + i).map((r) => (
            <clipPath key={`clip-r-${r}`} id={`clip-r-${r}`}>
              <circle cx="0" cy="0" r={r - 2} />
            </clipPath>
          ))}

          <marker id="arrow" viewBox="0 0 10 10" refX="28" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9 z" fill={theme.loveChannelColor || '#f43f5e'} />
          </marker>
        </defs>

        {/* 1. BACKGROUND PAN RECEIVER RECT - Receives pan clicks only when clicking on empty space! */}
        <rect
          id="canvas-pan-bg-rect"
          x="0"
          y="0"
          width="100%"
          height="100%"
          fill="transparent"
          className={isPanning ? 'cursor-grabbing' : 'cursor-grab'}
          style={{ touchAction: 'none' }}
          onPointerDown={handleCanvasBackgroundPointerDown}
          onTouchStart={handleCanvasBackgroundTouchStart}
          onMouseDown={handleCanvasBackgroundMouseDown}
        />

        {/* 2. TRANSFORMED WORLD LAYER (mutated imperatively for 0-re-render pan/zoom) */}
        <g
          ref={worldGroupRef}
          transform={`translate(${transformRef.current.x}, ${transformRef.current.y}) scale(${transformRef.current.scale})`}
        >
          {/* MAP BACKGROUND IMAGE - Anchored to coordinate system */}
          {theme.networkBgImage && (
            <image
              href={theme.networkBgImage}
              x="-1500"
              y="-1000"
              width="3000"
              height="2000"
              preserveAspectRatio="xMidYMid slice"
              opacity="0.85"
              className="pointer-events-none"
            />
          )}

          {/* DIRECTED LOVE FLOW SPLIT BEAMS */}
          {flowBeamGeometries.map((b) => {
            const beamColor = theme.loveChannelColor || '#f43f5e';
            return (
              <g key={`flow-${b.key}`} className="pointer-events-none">
                {connectionStyle === 'circle' ? (
                  <>
                    <path
                      d={`M ${b.fromX} ${b.fromY} A ${b.distance / 2} ${b.distance / 2} 0 0 1 ${b.toX} ${b.toY}`}
                      fill="none"
                      stroke={beamColor}
                      strokeWidth="7"
                      strokeOpacity="0.2"
                    />
                    <path
                      d={`M ${b.fromX} ${b.fromY} A ${b.distance / 2} ${b.distance / 2} 0 0 1 ${b.toX} ${b.toY}`}
                      fill="none"
                      stroke={beamColor}
                      strokeWidth="3"
                      strokeDasharray="6 3"
                      strokeOpacity="0.85"
                      markerEnd="url(#arrow)"
                    />
                  </>
                ) : (
                  <>
                    <line
                      x1={b.fromX}
                      y1={b.fromY}
                      x2={b.toX}
                      y2={b.toY}
                      stroke={beamColor}
                      strokeWidth="7"
                      strokeOpacity="0.2"
                    />
                    <line
                      x1={b.fromX}
                      y1={b.fromY}
                      x2={b.toX}
                      y2={b.toY}
                      stroke={beamColor}
                      strokeWidth="3"
                      strokeDasharray="6 3"
                      strokeOpacity="0.85"
                      markerEnd="url(#arrow)"
                    />
                  </>
                )}
              </g>
            );
          })}

          {/* ISOLATED REF-DRIVEN ANIMATED LOVE FLOW PARTICLES (0 React re-renders per frame) */}
          <FlowParticlesLayer
            enabled={liveFlowAnimationsEnabled}
            beams={flowBeamGeometries}
            connectionStyle={connectionStyle}
            particleColor={theme.loveChannelColor || '#f43f5e'}
          />

          {/* REGULAR WEB CONNECTIONS */}
          {visibleConnections.map(conn => {
            const sourcePony = nodeMap.get(conn.source);
            const targetPony = nodeMap.get(conn.target);
            if (!sourcePony || !targetPony) return null;

            const srcPos = getPonyCoords(sourcePony);
            const tgtPos = getPonyCoords(targetPony);
            const isSelected = selectedConnectionId === conn.id;
            const strokeColor = getConnectionColor(conn.connectionType);
            const strokeWidth = Math.max(2, conn.strength * 1.5);

            const dx = tgtPos.x - srcPos.x;
            const dy = tgtPos.y - srcPos.y;
            const dist = Math.hypot(dx, dy);
            const midX = (srcPos.x + tgtPos.x) / 2;
            const midY = (srcPos.y + tgtPos.y) / 2;
            const radius = dist / 2;

            return (
              <g 
                key={conn.id} 
                className="cursor-pointer group"
                style={{ touchAction: 'none' }}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  setSelectedConnectionId(conn.id);
                  onSelectPony(null);
                  setSelectedPonyIds(new Set());
                }}
                onMouseDown={(e) => {
                  e.stopPropagation();
                  setSelectedConnectionId(conn.id);
                  onSelectPony(null);
                  setSelectedPonyIds(new Set());
                }}
              >
                {connectionStyle === 'circle' ? (
                  <>
                    <circle
                      cx={midX}
                      cy={midY}
                      r={radius}
                      fill="none"
                      stroke="transparent"
                      strokeWidth={24}
                    />
                    <circle
                      cx={midX}
                      cy={midY}
                      r={radius}
                      fill="none"
                      stroke={strokeColor}
                      strokeWidth={strokeWidth}
                      strokeOpacity={isSelected ? 1 : 0.6}
                      className="group-hover:stroke-white transition-all duration-300"
                    />
                  </>
                ) : (
                  <>
                    <line
                      x1={srcPos.x}
                      y1={srcPos.y}
                      x2={tgtPos.x}
                      y2={tgtPos.y}
                      stroke="transparent"
                      strokeWidth={24}
                    />
                    <line
                      x1={srcPos.x}
                      y1={srcPos.y}
                      x2={tgtPos.x}
                      y2={tgtPos.y}
                      stroke={strokeColor}
                      strokeWidth={strokeWidth}
                      strokeOpacity={isSelected ? 1 : 0.6}
                      className="group-hover:stroke-white transition-all duration-300"
                    />
                  </>
                )}
              </g>
            );
          })}

          {/* PONY NODES (Top-most in SVG, receive pointer events first!) */}
          {visiblePonies.map(pony => {
            const isSelected = selectedPonyIds.has(pony.id);
            const isConnectSource = connectSourceId === pony.id;
            const matchesSearch = isMatch(pony);

            // Total cumulative love received by this pony point
            const receivedData = receivedLoveMap.get(pony.id) || { totalReceived: 0, dailyReceived: 0 };
            const totalReceived = receivedData.totalReceived;

            // Is this pony the top receiver (Apex of hierarchy)?
            const isApexReceiver = maxReceivedLove > 0 && totalReceived === maxReceivedLove;

            // Dynamic hierarchy radius: points always scale by love received by default (more love = larger, more prominent point)
            let radius = 34;
            if (maxReceivedLove > 0) {
              const ratio = totalReceived / maxReceivedLove;
              radius = Math.round(30 + ratio * 16); // Scales from 30px to 46px
            }

            const nodeOpacity = 1;

            const isTransparentMapBorders = !!(theme.transparentAllBorders || theme.transparentMapBorder);

            // Theme-compliant ring / border colors
            const nodeBorderColor = isTransparentMapBorders
              ? 'transparent'
              : isSelected
              ? (theme.borderHoverColor || theme.buttonColor || theme.borderColor || '#ec4899')
              : isConnectSource
              ? (theme.buttonColor || '#ec4899')
              : isApexReceiver
              ? (theme.borderHoverColor || theme.buttonColor || theme.borderColor || '#a855f7')
              : (theme.borderColor || '#a855f7');

            const equippedBorderColor = isTransparentMapBorders
              ? 'transparent'
              : pony.customData?.equippedBorder === 'rainbow-glow'
              ? (theme.rainbowGlowColor || theme.borderEffectColor || '#ec4899')
              : (theme.borderEffectColor || theme.rainbowGlowColor || theme.borderHoverColor || theme.borderColor || '#ec4899');

            const nodeCoords = getPonyCoords(pony);

            return (
              <g
                key={pony.id}
                id={`pony-node-${pony.id}`}
                transform={`translate(${nodeCoords.x}, ${nodeCoords.y})`}
                className="cursor-pointer group"
                opacity={nodeOpacity}
                style={{ touchAction: 'none' }}
                onPointerDown={(e) => handleNodePointerDown(e, pony)}
                onTouchStart={(e) => handleNodeTouchStart(e, pony)}
                onMouseDown={(e) => handleNodeMouseDown(e, pony)}
                onClick={(e) => handleNodeClick(e, pony)}
                onDoubleClick={(e) => {
                  e.stopPropagation();
                  onOpenFullDetailModal(pony.id);
                }}
                onContextMenu={(e) => handleNodeContextMenu(e, pony)}
              >
                {/* Aura Ring for Selected, Connect Source, or Apex Nodes */}
                {(isSelected || isConnectSource || isApexReceiver || (searchQuery.trim() && matchesSearch)) && !isTransparentMapBorders && (
                  <circle
                    r={radius + 16}
                    fill="none"
                    stroke={nodeBorderColor}
                    strokeWidth={isSelected ? 3.5 : 2.5}
                    strokeDasharray={isSelected ? '6 4' : '8 4'}
                    className={liveFlowAnimationsEnabled ? 'animate-spin' : ''}
                    style={liveFlowAnimationsEnabled ? { animationDuration: isApexReceiver ? '6s' : '9s' } : undefined}
                    opacity={0.9}
                  />
                )}

                {/* Translucent Halo Rings (replaces expensive feGaussianBlur filter) */}
                {!isTransparentMapBorders && (
                  <>
                    <circle
                      r={radius + 11}
                      fill={nodeBorderColor}
                      fillOpacity={isSelected ? 0.16 : isApexReceiver ? 0.12 : 0.05}
                      className="pointer-events-none"
                    />
                    <circle
                      r={radius + 6}
                      fill={nodeBorderColor}
                      fillOpacity={isSelected ? 0.28 : isApexReceiver ? 0.2 : 0.09}
                      className="pointer-events-none"
                    />
                  </>
                )}

                {/* Equipped Custom Profile Border Ring */}
                {pony.customData?.equippedBorder && !isTransparentMapBorders && (
                  <circle
                    r={radius + 5}
                    fill="none"
                    stroke={equippedBorderColor}
                    strokeWidth="3.5"
                    strokeDasharray="6 3"
                    className={liveFlowAnimationsEnabled ? 'animate-spin' : ''}
                    style={liveFlowAnimationsEnabled ? { animationDuration: '10s' } : undefined}
                  />
                )}

                {/* Base Node Disc */}
                <circle
                  r={radius}
                  fill={theme.bgColor || '#0f172a'}
                  stroke={nodeBorderColor}
                  strokeWidth={isSelected ? 4 : isApexReceiver ? 3.5 : 2.5}
                  className="transition-all duration-150 group-hover:scale-105"
                />

                {/* Avatar Icon (Image or Emoji/Emoticon) */}
                {pony.avatarIcon && (pony.avatarIcon.startsWith('data:image') || pony.avatarIcon.startsWith('http')) ? (
                  <image
                    x={-radius + 2}
                    y={-radius + 2}
                    width={(radius - 2) * 2}
                    height={(radius - 2) * 2}
                    href={pony.avatarIcon}
                    clipPath={`url(#clip-r-${Math.min(46, Math.max(30, radius))})`}
                    preserveAspectRatio="xMidYMid slice"
                    className="select-none pointer-events-none"
                  />
                ) : (
                  (() => {
                    const iconStr = pony.avatarIcon || '💖';
                    const codeLen = [...iconStr].length;
                    const svgFontSize =
                      codeLen >= 4 ? '12' : codeLen >= 2 ? '16' : radius > 38 ? '25' : '22';
                    return (
                      <text
                        x="0"
                        y={codeLen >= 2 ? '4' : '6'}
                        textAnchor="middle"
                        fill={theme.textColor || '#f1f5f9'}
                        fontSize={svgFontSize}
                        fontWeight={codeLen >= 2 ? '700' : '400'}
                        className="select-none pointer-events-none"
                      >
                        {iconStr}
                      </text>
                    );
                  })()
                )}

                {/* Name Label Badge (Clicking directly opens profile modal) */}
                <g 
                  transform={`translate(0, ${radius + 18})`}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (hasDraggedRef.current) return;
                    onSelectPony(pony.id);
                    setSelectedPonyIds(new Set([pony.id]));
                    onOpenFullDetailModal(pony.id);
                  }}
                >
                  <rect
                    x="-68"
                    y="-12"
                    width="136"
                    height="24"
                    rx="12"
                    fill={theme.bgColor ? `${theme.bgColor}f0` : '#0f172a'}
                    stroke={nodeBorderColor}
                    strokeWidth={isSelected ? '2' : '1'}
                    className="shadow-md transition-colors"
                  />
                  <text
                    x="0"
                    y="3"
                    textAnchor="middle"
                    fill={theme.textColor}
                    fontSize="11"
                    fontWeight="700"
                    className="select-none pointer-events-none font-sans"
                  >
                    {pony.name.length > 16 ? pony.name.slice(0, 15) + '…' : pony.name}
                  </text>
                </g>

                {/* Sub-badge: Total Love Cumulatively Received on this point! */}
                <g transform={`translate(0, ${radius + 38})`}>
                  <rect
                    x="-45"
                    y="-9"
                    width="90"
                    height="18"
                    rx="9"
                    fill={theme.bgColor ? `${theme.bgColor}e0` : '#1e1b4b'}
                    stroke={isTransparentMapBorders ? 'transparent' : (theme.borderColor || '#a855f7')}
                    strokeWidth="1.2"
                    opacity={0.95}
                  />
                  <text
                    x="0"
                    y="4"
                    textAnchor="middle"
                    fill={theme.textColor || '#f1f5f9'}
                    fontSize="10"
                    fontWeight="800"
                    className="select-none pointer-events-none font-sans tracking-wide"
                  >
                    {getPonyTotalOverallLove(pony).toLocaleString()}
                  </text>
                </g>
              </g>
            );
          })}
        </g>
      </svg>

      {/* FLOATING SELECTED PONY INSPECTOR CARD */}
      {singleSelectedPony && (
        <div 
          className="absolute bottom-3 left-3 sm:bottom-4 sm:left-4 z-20 w-80 max-w-[calc(100vw-24px)] border rounded-2xl p-4 shadow-2xl animate-in fade-in slide-in-from-bottom-2 text-xs theme-border-hover overflow-hidden transition-colors"
          style={{ 
            borderColor: theme.transparentAllBorders ? 'transparent' : (singleSelectedPony.profileBorderColor || theme.borderColor),
            backgroundColor: theme.bgColor,
          }}
        >
          {singleSelectedPony.profileBgImage && (
            <div 
              className="absolute inset-0 z-0 opacity-30 pointer-events-none"
              style={{ 
                backgroundImage: `url(${singleSelectedPony.profileBgImage})`,
                backgroundSize: 'cover',
                backgroundPosition: 'center',
              }}
            />
          )}
          
          <div className="relative z-10 flex items-center justify-between pb-2.5 border-b" style={{ borderColor: theme.transparentAllBorders ? 'transparent' : (singleSelectedPony.profileBorderColor || theme.borderColor) }}>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onOpenFullDetailModal(singleSelectedPony.id)}
                className="cursor-pointer hover:scale-105 transition-transform shrink-0"
                title={`Open ${singleSelectedPony.name}'s profile`}
              >
                {singleSelectedPony.avatarIcon && (singleSelectedPony.avatarIcon.startsWith('data:image') || singleSelectedPony.avatarIcon.startsWith('http')) ? (
                  <img 
                    src={singleSelectedPony.avatarIcon} 
                    alt={singleSelectedPony.name} 
                    className="w-10 h-10 rounded-xl border object-cover shadow-lg"
                    style={{ backgroundColor: theme.bgColor, borderColor: effectiveBorderColor }}
                  />
                ) : (
                  <span className="text-2xl">{singleSelectedPony.avatarIcon || '💖'}</span>
                )}
              </button>
              <div>
                <div className="flex items-center gap-1.5">
                  <button 
                    onClick={() => onOpenFullDetailModal(singleSelectedPony.id)}
                    className="text-sm block leading-tight font-bold hover:underline transition-colors text-left cursor-pointer"
                    style={{ color: singleSelectedPony.profileTextColor || theme.textColor }}
                  >
                    {singleSelectedPony.name}
                  </button>
                </div>
              </div>
            </div>
            <button
              onClick={() => {
                setSelectedPonyIds(new Set());
                onSelectPony(null);
              }}
              className="hover:opacity-100 opacity-60 p-1 rounded-lg hover:bg-white/10 cursor-pointer"
              style={{ color: singleSelectedPony.profileTextColor || theme.textColor }}
            >
              ✕
            </button>
          </div>

          <div className="relative z-10 mt-2.5 space-y-1.5" style={{ color: singleSelectedPony.profileTextColor || theme.textColor }}>
            <div className="flex justify-between items-center text-[11px]">
              <span className="opacity-70">Total Overall Love:</span>
              <strong className="font-bold">
                {getPonyTotalOverallLove(singleSelectedPony).toLocaleString()} Love
              </strong>
            </div>

            <div className="flex justify-between items-center text-[11px]">
              <span className="opacity-70">Connections:</span>
              <span className="font-semibold">
                {connections.filter(c => c.source === singleSelectedPony.id || c.target === singleSelectedPony.id).length}
              </span>
            </div>
          </div>

          <div className="relative z-10 mt-3 pt-2.5 border-t flex items-center gap-1.5" style={{ borderColor: theme.transparentAllBorders ? 'transparent' : (singleSelectedPony.profileBorderColor || theme.borderColor) }}>
            <button
              onClick={() => onOpenFullDetailModal(singleSelectedPony.id)}
              className="flex-1 py-1.5 px-2 rounded-xl font-bold text-xs flex items-center justify-center shadow-md transition-all border cursor-pointer theme-border-hover"
              style={{ backgroundColor: theme.buttonColor, color: theme.buttonTextColor, borderColor: effectiveBorderColor }}
            >
              <span>Profile</span>
            </button>

            {(() => {
              const myPonyId = currentUserPonyId || userPony?.id;
              const isMyPony = isOwner(singleSelectedPony);
              const isConnectedToUser = myPonyId
                ? connections.some(c => (c.source === myPonyId && c.target === singleSelectedPony.id) || (c.target === myPonyId && c.source === singleSelectedPony.id))
                : false;

              if (isMyPony) {
                return (
                  <div
                    className="flex-1 py-1.5 px-2 rounded-xl font-bold text-xs flex items-center justify-center shadow-md select-none border"
                    style={{ backgroundColor: theme.buttonColor, color: theme.buttonTextColor, borderColor: effectiveBorderColor }}
                    title="You own this pony"
                  >
                    <span>Owned</span>
                  </div>
                );
              }

              if (isConnectedToUser) {
                return (
                  <div
                    className="flex-1 py-1.5 px-2 rounded-xl border text-xs font-bold flex items-center justify-center select-none"
                    style={{ backgroundColor: theme.bgColor, borderColor: effectiveBorderColor, color: theme.textColor }}
                    title={`Connected directly to ${userPony?.name || 'your pony'}`}
                  >
                    <span>Connected</span>
                  </div>
                );
              }

              if (!currentUserId || !myPonyId) {
                return null;
              }

              return (
                <button
                  onClick={() => {
                    if (myPonyId && myPonyId !== singleSelectedPony.id) {
                      onCreateConnection(myPonyId, singleSelectedPony.id, 'friendship');
                    }
                  }}
                  className="flex-1 py-1.5 px-2 rounded-xl font-bold text-xs flex items-center justify-center shadow-md transition-all border cursor-pointer theme-border-hover"
                  style={{ backgroundColor: theme.buttonColor, color: theme.buttonTextColor, borderColor: effectiveBorderColor }}
                  title={`Connect directly to ${userPony?.name || 'your pony'}`}
                >
                  <span>Connect</span>
                </button>
              );
            })()}
          </div>
        </div>
      )}

      {/* RIGHT-CLICK CONTEXT MENU */}
      {contextMenu.visible && (
        <div
          className="absolute z-50 border rounded-xl py-1.5 shadow-2xl text-xs w-48 animate-in fade-in zoom-in-95 duration-100"
          style={{
            backgroundColor: theme.bgColor,
            borderColor: effectiveBorderColor,
            color: theme.textColor,
            left: Math.min(contextMenu.x, (containerRef.current?.clientWidth || 500) - 200),
            top: Math.min(contextMenu.y, (containerRef.current?.clientHeight || 400) - 200),
          }}
          onClick={(e) => e.stopPropagation()}
        >
          {contextPony ? (
            <>
              <div
                className="px-3 py-1.5 border-b text-[11px] font-bold flex items-center gap-1.5"
                style={{ borderColor: effectiveBorderColor, color: theme.textColor }}
              >
                <span
                  className="w-5 h-5 rounded flex items-center justify-center shrink-0 overflow-hidden border"
                  style={{ backgroundColor: theme.bgColor, borderColor: effectiveBorderColor }}
                >
                  {contextPony.avatarIcon && (contextPony.avatarIcon.startsWith('data:image') || contextPony.avatarIcon.startsWith('http')) ? (
                    <img src={contextPony.avatarIcon} alt="" className="w-full h-full object-cover" />
                  ) : (
                    contextPony.avatarIcon
                  )}
                </span>
                <span className="truncate">{contextPony.name}</span>
              </div>

              <button
                onClick={() => {
                  setContextMenu(prev => ({ ...prev, visible: false }));
                  onSelectPony(contextPony.id);
                  onOpenFullDetailModal(contextPony.id);
                }}
                className="w-full px-3 py-2 text-left hover:bg-white/10 flex items-center gap-2 cursor-pointer"
                style={{ color: theme.textColor }}
              >
                <span>Profile</span>
              </button>

              {/* Make Connection: Connect directly to user's pony */}
              {(() => {
                const myPonyId = currentUserPonyId || userPony?.id;
                const isMyPony = isOwner(contextPony);
                const isAlreadyConnected = myPonyId 
                  ? connections.some(c => (c.source === myPonyId && c.target === contextPony.id) || (c.target === myPonyId && c.source === contextPony.id))
                  : false;

                if (isMyPony) {
                  return (
                    <div className="w-full px-3 py-2 text-left text-amber-400 select-none opacity-80 text-xs font-bold">
                      <span>Owned</span>
                    </div>
                  );
                }

                if (isAlreadyConnected) {
                  return (
                    <div className="w-full px-3 py-2 text-left text-emerald-400 select-none opacity-80 text-xs font-bold">
                      <span>Connected</span>
                    </div>
                  );
                }

                if (!currentUserId || !myPonyId) {
                  return null;
                }

                return (
                  <button
                    onClick={() => {
                      setContextMenu(prev => ({ ...prev, visible: false }));
                      if (myPonyId && myPonyId !== contextPony.id) {
                        onCreateConnection(myPonyId, contextPony.id, 'friendship');
                      }
                    }}
                    className="w-full px-3 py-2 text-left hover:bg-white/10 flex items-center gap-2 font-bold cursor-pointer"
                    style={{ color: theme.buttonColor }}
                  >
                    <span>Connect</span>
                  </button>
                );
              })()}



              {/* Delete Pony: available when pony is owned by the user or admin */}
              {(isOwner(contextPony) || isAdmin) && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    const targetPony = contextPony;
                    setContextMenu(prev => ({ ...prev, visible: false }));
                    if (targetPony) {
                      setPonyPendingDelete(targetPony);
                    }
                  }}
                  className="w-full px-3 py-2 text-left hover:bg-red-950/70 text-red-400 hover:text-red-200 flex items-center gap-2 cursor-pointer font-semibold transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5 text-red-400" />
                  Delete Pony
                </button>
              )}
            </>
          ) : (
            <>
              {canAddPony && (
                <button
                  onClick={() => {
                    setContextMenu(prev => ({ ...prev, visible: false }));
                    onOpenAddModal({ x: contextMenu.canvasX, y: contextMenu.canvasY });
                  }}
                  className="w-full px-3 py-2 text-left hover:bg-white/10 flex items-center gap-2 cursor-pointer"
                  style={{ color: theme.textColor }}
                >
                  <Plus className="w-3.5 h-3.5" style={{ color: theme.buttonColor }} />
                  Add Pony Here
                </button>
              )}

              <button
                onClick={() => {
                  setContextMenu(prev => ({ ...prev, visible: false }));
                  handleResetView();
                }}
                className="w-full px-3 py-2 text-left hover:bg-white/10 flex items-center gap-2 cursor-pointer"
                style={{ color: theme.textColor }}
              >
                <Maximize2 className="w-3.5 h-3.5" style={{ color: theme.buttonColor }} />
                Reset View
              </button>
            </>
          )}
        </div>
      )}

      {/* CONNECTION CHANNEL INFO CARD */}
      {selectedConnection && (
        <div
          className="absolute bottom-4 right-4 z-20 w-72 border rounded-xl p-4 shadow-2xl animate-in fade-in text-xs"
          style={{ backgroundColor: theme.bgColor, borderColor: effectiveBorderColor, color: theme.textColor }}
        >
          <div className="flex items-center justify-between pb-2 border-b" style={{ borderColor: effectiveBorderColor }}>
            <span className="font-bold flex items-center gap-1.5" style={{ color: theme.textColor }}>
              <Link2 className="w-3.5 h-3.5" style={{ color: theme.connectionLineColor || theme.buttonColor }} />
              Connection Channel
            </span>
            <button
              onClick={() => setSelectedConnectionId(null)}
              className="opacity-70 hover:opacity-100 cursor-pointer"
              style={{ color: theme.textColor }}
            >
              ✕
            </button>
          </div>
          <div className="mt-2 space-y-1.5" style={{ color: theme.textColor }}>
            <p>
              <span className="opacity-70">From:</span> <strong className="font-bold">{nodeMap.get(selectedConnection.source)?.name}</strong>
            </p>
            <p>
              <span className="opacity-70">To:</span> <strong className="font-bold">{nodeMap.get(selectedConnection.target)?.name}</strong>
            </p>
            {(Boolean(currentUserId) && (isAdmin || isOwner(nodeMap.get(selectedConnection.source)) || isOwner(nodeMap.get(selectedConnection.target)))) && (
              <button
                onClick={() => {
                  setConnectionPendingDelete(selectedConnection);
                }}
                className="w-full mt-3 py-1.5 rounded-lg bg-red-900/30 hover:bg-red-800/50 text-red-300 border border-red-700/40 flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Unlink className="w-3.5 h-3.5" />
                Sever Connection Link
              </button>
            )}
          </div>
        </div>
      )}
      
      {/* IN-APP CONFIRMATION MODAL FOR DELETING CONNECTION */}
      {connectionPendingDelete && (
        <AdminConfirmModal
          isOpen={!!connectionPendingDelete}
          onClose={() => setConnectionPendingDelete(null)}
          type="delete"
          title="Sever Friendship"
          message="Are you sure you want to sever this friendship connection? This action is permanent."
          onConfirm={() => {
            onDeleteConnection(connectionPendingDelete.id);
            setSelectedConnectionId(null);
          }}
          entityName={`${nodeMap.get(connectionPendingDelete.source)?.name} & ${nodeMap.get(connectionPendingDelete.target)?.name}`}
        />
      )}

      {/* IN-APP CONFIRMATION MODAL FOR DELETING PONY */}
      {ponyPendingDelete && (
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 animate-in fade-in"
          onClick={() => setPonyPendingDelete(null)}
        >
          <div 
            className="w-full max-w-sm border rounded-2xl p-5 shadow-2xl animate-in zoom-in-95"
            style={{ backgroundColor: theme.bgColor, borderColor: effectiveBorderColor, color: theme.textColor }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 text-red-400 mb-3">
              <div className="p-2 rounded-xl bg-red-950/80 border border-red-500/30">
                <AlertTriangle className="w-5 h-5 text-red-400" />
              </div>
              <div>
                <h4 className="text-sm font-bold" style={{ color: theme.textColor }}>Delete Pony Node?</h4>
                <p className="text-[11px] opacity-70" style={{ color: theme.textColor }}>This action cannot be undone.</p>
              </div>
            </div>

            <div
              className="my-3 p-3 rounded-xl border flex items-center gap-2.5"
              style={{ backgroundColor: theme.bgColor, borderColor: effectiveBorderColor }}
            >
              <PonyAvatar pony={ponyPendingDelete} theme={theme} size="md" />
              <div>
                <strong className="text-xs block" style={{ color: theme.textColor }}>{ponyPendingDelete.name}</strong>
              </div>
            </div>

            <p className="text-xs opacity-85 leading-relaxed mb-4" style={{ color: theme.textColor }}>
              Are you sure you want to remove <strong className="font-bold">{ponyPendingDelete.name}</strong> from the network web? All associated love channel links and splits will be severed.
            </p>

            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setPonyPendingDelete(null)}
                className="px-4 py-2 rounded-xl border hover:opacity-80 font-semibold text-xs transition-colors cursor-pointer"
                style={{ backgroundColor: theme.bgColor, borderColor: effectiveBorderColor, color: theme.textColor }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const idToDelete = ponyPendingDelete.id;
                  setPonyPendingDelete(null);
                  setSelectedPonyIds(new Set());
                  onSelectPony(null);
                  onDeletePony(idToDelete);
                }}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold text-xs flex items-center gap-1.5 shadow-lg shadow-red-600/30 transition-all cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Yes, Delete Pony
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
