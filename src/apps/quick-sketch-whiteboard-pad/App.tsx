import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ChangeEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import {
  IconAlertTriangle,
  IconArrowBackUp,
  IconArrowDown,
  IconArrowUp,
  IconCheck,
  IconCopy,
  IconDownload,
  IconEraser,
  IconFileCode,
  IconKeyboard,
  IconPalette,
  IconPhoto,
  IconRefresh,
  IconRotateClockwise2,
  IconSparkles,
  IconStack2,
  IconTrash,
  IconUpload,
} from '@tabler/icons-react';
import { Copy, Range } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  BACKDROP_CONFIGS,
  BACKDROP_MODES,
  FILL_PALETTE,
  LIMITS,
  ROUGHNESS_MODES,
  SCENE_HEIGHT,
  SCENE_WIDTH,
  STROKE_PALETTE,
  STROKE_STYLES,
  TOOL_IDS,
  bringForward,
  buildElementPaths,
  canRedo,
  canUndo,
  clamp,
  createEmptyScene,
  createHistory,
  createSampleScene,
  deleteElement,
  duplicateElement,
  exportSceneSvg,
  findTopElementAt,
  getElementBounds,
  getFontFamily,
  getSceneStats,
  getStrokeDasharray,
  hashSeed,
  isValidHexColor,
  moveElement,
  normalizeElementGeometry,
  normalizeHexColor,
  parseAndValidateScene,
  pushHistory,
  redoHistory,
  round1,
  sendBackward,
  serializeScene,
  undoHistory,
  updateElement,
  type BackdropMode,
  type BoardElement,
  type BoardScene,
  type Point,
  type RoughnessMode,
  type SceneErrorCode,
  type StrokeStyle,
  type ToolType,
} from './whiteboard';

const TOOL_LABEL_KEYS: Record<ToolType, string> = {
  select: 'toolSelect',
  pen: 'toolPen',
  rect: 'toolRect',
  diamond: 'toolDiamond',
  ellipse: 'toolEllipse',
  line: 'toolLine',
  arrow: 'toolArrow',
  text: 'toolText',
};

const BACKDROP_LABEL_KEYS: Record<BackdropMode, string> = {
  white: 'backdropWhite',
  paper: 'backdropPaper',
  blueprint: 'backdropBlueprint',
  'dot-grid': 'backdropDotGrid',
  'square-grid': 'backdropSquareGrid',
};

const STROKE_STYLE_KEYS: Record<StrokeStyle, string> = {
  solid: 'styleSolid',
  dashed: 'styleDashed',
  dotted: 'styleDotted',
};

const ROUGHNESS_LABEL_KEYS: Record<RoughnessMode, string> = {
  rough: 'roughnessRough',
  crisp: 'roughnessCrisp',
};

const ERROR_LABEL_KEYS: Record<SceneErrorCode, string> = {
  empty: 'errorEmptyFile',
  tooLarge: 'errorTooLarge',
  invalidJson: 'errorInvalidJson',
  invalidSchema: 'errorInvalidSchema',
  invalidBackdrop: 'errorInvalidBackdrop',
  invalidRoughness: 'errorInvalidRoughness',
  tooManyElements: 'errorTooManyElements',
  invalidElement: 'errorInvalidElement',
  invalidColor: 'errorInvalidColor',
  invalidText: 'errorInvalidText',
};

type DragState =
  | {
      kind: 'draw';
      elementId: string;
      origin: Point;
      draft: BoardElement;
    }
  | {
      kind: 'move';
      elementId: string;
      origin: Point;
      baseElement: BoardElement;
      moved: boolean;
    };

type TextDraftState = {
  mode: 'create' | 'edit';
  elementId?: string;
  x: number;
  y: number;
  value: string;
};

function ToolIcon({ tool }: { tool: ToolType }) {
  const commonProps = {
    width: 18,
    height: 18,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 2,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true,
  };
  switch (tool) {
    case 'select':
      return (
        <svg {...commonProps}>
          <path d="M5 3l14 9-6 2-3 6z" />
        </svg>
      );
    case 'pen':
      return (
        <svg {...commonProps}>
          <path d="M4 20l4-1 11-11-3-3L5 16l-1 4z" />
          <path d="M14 6l4 4" />
        </svg>
      );
    case 'rect':
      return (
        <svg {...commonProps}>
          <rect x="4" y="6" width="16" height="12" rx="2" />
        </svg>
      );
    case 'diamond':
      return (
        <svg {...commonProps}>
          <path d="M12 3l9 9-9 9-9-9z" />
        </svg>
      );
    case 'ellipse':
      return (
        <svg {...commonProps}>
          <ellipse cx="12" cy="12" rx="8.5" ry="6.5" />
        </svg>
      );
    case 'line':
      return (
        <svg {...commonProps}>
          <path d="M5 19L19 5" />
        </svg>
      );
    case 'arrow':
      return (
        <svg {...commonProps}>
          <path d="M5 19L19 5" />
          <path d="M11 5h8v8" />
        </svg>
      );
    case 'text':
      return (
        <svg {...commonProps}>
          <path d="M5 6h14" />
          <path d="M12 6v13" />
          <path d="M9 19h6" />
        </svg>
      );
  }
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

function formatStatBytes(lang: AppProps['lang'], bytes: number, unit: string): string {
  return `${formatNumber(lang, bytes, { maximumFractionDigits: 0 })} ${unit}`;
}

export default function App({ ui, common, lang }: AppProps) {
  const dir = getLocale(lang).dir;
  const svgRef = useRef<SVGSVGElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const textInputRef = useRef<HTMLInputElement | null>(null);
  const nextIdCounterRef = useRef(1);

  const [history, setHistory] = useState(() => createHistory<BoardScene>(createSampleScene()));
  const scene = history.present;

  const [tool, setTool] = useState<ToolType>('select');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [strokeColor, setStrokeColor] = useState<string>('#1e293b');
  const [strokeHexInput, setStrokeHexInput] = useState<string>('#1e293b');
  const [hexError, setHexError] = useState<string | null>(null);
  const [fillColor, setFillColor] = useState<string>('#dbeafe');
  const [strokeWidth, setStrokeWidth] = useState<number>(2);
  const [strokeStyle, setStrokeStyle] = useState<StrokeStyle>('solid');
  const [opacity, setOpacity] = useState<number>(100);
  const [fontSize, setFontSize] = useState<number>(20);
  const [transparentExport, setTransparentExport] = useState<boolean>(false);

  const [dragState, setDragState] = useState<DragState | null>(null);
  const [textDraft, setTextDraft] = useState<TextDraftState | null>(null);
  const [statusMessage, setStatusMessage] = useState<string>(ui.statusReady);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const makeElementId = useCallback((): string => {
    const id = `el-${Date.now().toString(36)}-${nextIdCounterRef.current}`;
    nextIdCounterRef.current += 1;
    return id;
  }, []);

  const commitScene = useCallback((next: BoardScene) => {
    setHistory((prev) => pushHistory(prev, next));
  }, []);

  const previewScene = useMemo((): BoardScene => {
    if (!dragState) return scene;
    if (dragState.kind === 'draw') {
      return { ...scene, elements: [...scene.elements, dragState.draft] };
    }
    return {
      ...scene,
      elements: scene.elements.map((el) =>
        el.id === dragState.elementId ? dragState.baseElement : el,
      ),
    };
  }, [dragState, scene]);

  const selectedElement = useMemo(
    () => previewScene.elements.find((el) => el.id === selectedId) ?? null,
    [previewScene.elements, selectedId],
  );

  const svgMarkup = useMemo(
    () => exportSceneSvg(scene, { transparent: transparentExport }),
    [scene, transparentExport],
  );

  const stats = useMemo(() => getSceneStats(scene), [scene]);

  const backdropCfg = BACKDROP_CONFIGS[previewScene.backdrop];
  const fontFamily = getFontFamily(previewScene.roughness);

  // Sync inspector controls when selecting an existing element
  useEffect(() => {
    if (!selectedElement) return;
    setStrokeColor(selectedElement.stroke);
    setStrokeHexInput(selectedElement.stroke);
    setHexError(null);
    setFillColor(selectedElement.fill);
    setStrokeWidth(selectedElement.strokeWidth);
    setStrokeStyle(selectedElement.strokeStyle);
    setOpacity(selectedElement.opacity);
    if (selectedElement.type === 'text' && selectedElement.fontSize) {
      setFontSize(selectedElement.fontSize);
    }
  }, [selectedElement?.id]);

  // Focus text input when opening inline text editor
  useEffect(() => {
    if (textDraft) {
      textInputRef.current?.focus();
    }
  }, [textDraft?.mode, textDraft?.elementId, textDraft?.x, textDraft?.y]);

  const clientToSvgPoint = useCallback((clientX: number, clientY: number): Point => {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    const rect = svg.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return { x: 0, y: 0 };
    const x = ((clientX - rect.left) / rect.width) * previewScene.width;
    const y = ((clientY - rect.top) / rect.height) * previewScene.height;
    return {
      x: clamp(round1(x), 0, previewScene.width),
      y: clamp(round1(y), 0, previewScene.height),
    };
  }, [previewScene.height, previewScene.width]);

  const handleUndo = useCallback(() => {
    setHistory((prev) => undoHistory(prev));
    setErrorMessage(null);
    setStatusMessage(ui.statusReady);
  }, [ui.statusReady]);

  const handleRedo = useCallback(() => {
    setHistory((prev) => redoHistory(prev));
    setErrorMessage(null);
    setStatusMessage(ui.statusReady);
  }, [ui.statusReady]);

  const handleDeleteSelected = useCallback(() => {
    if (!selectedId) return;
    commitScene({ ...scene, elements: deleteElement(scene.elements, selectedId) });
    setSelectedId(null);
    setErrorMessage(null);
  }, [commitScene, scene, selectedId]);

  const handleDuplicateSelected = useCallback(() => {
    if (!selectedElement) return;
    if (scene.elements.length >= LIMITS.maxElements) {
      setErrorMessage(ui.statusLimitReached);
      return;
    }
    const newId = makeElementId();
    const copy = duplicateElement(selectedElement, newId, 24);
    commitScene({ ...scene, elements: [...scene.elements, copy] });
    setSelectedId(newId);
    setErrorMessage(null);
  }, [commitScene, makeElementId, scene, selectedElement, ui.statusLimitReached]);

  const handleBringForward = useCallback(() => {
    if (!selectedId) return;
    commitScene({ ...scene, elements: bringForward(scene.elements, selectedId) });
  }, [commitScene, scene, selectedId]);

  const handleSendBackward = useCallback(() => {
    if (!selectedId) return;
    commitScene({ ...scene, elements: sendBackward(scene.elements, selectedId) });
  }, [commitScene, scene, selectedId]);

  const handleClearBoard = useCallback(() => {
    if (scene.elements.length === 0) return;
    commitScene(createEmptyScene(scene.backdrop, scene.roughness));
    setSelectedId(null);
    setTextDraft(null);
    setErrorMessage(null);
    setStatusMessage(ui.statusCleared);
  }, [commitScene, scene.backdrop, scene.elements.length, scene.roughness, ui.statusCleared]);

  const handleLoadSample = useCallback(() => {
    commitScene(createSampleScene());
    setSelectedId(null);
    setTextDraft(null);
    setErrorMessage(null);
    setStatusMessage(ui.statusSampleLoaded);
  }, [commitScene, ui.statusSampleLoaded]);

  // Keyboard shortcuts (ignored when typing inside inputs/textareas)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') {
        if (selectedId) {
          e.preventDefault();
          handleDuplicateSelected();
        }
        return;
      }
      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedId) {
          e.preventDefault();
          handleDeleteSelected();
        }
        return;
      }
      if (e.key === 'Escape') {
        setSelectedId(null);
        setTextDraft(null);
        return;
      }

      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const lower = e.key.toLowerCase();
      const map: Record<string, ToolType> = {
        v: 'select',
        p: 'pen',
        r: 'rect',
        d: 'diamond',
        e: 'ellipse',
        l: 'line',
        a: 'arrow',
        t: 'text',
      };
      if (map[lower]) {
        setTool(map[lower]);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleDeleteSelected, handleDuplicateSelected, handleRedo, handleUndo, selectedId]);

  const applySelectedPatch = useCallback(
    (patch: Partial<Omit<BoardElement, 'id' | 'type'>>) => {
      if (!selectedId) return;
      commitScene({
        ...scene,
        elements: updateElement(scene.elements, selectedId, patch),
      });
    },
    [commitScene, scene, selectedId],
  );

  const handleStrokeColorPick = (color: string) => {
    setStrokeColor(color);
    setStrokeHexInput(color);
    setHexError(null);
    if (selectedId) applySelectedPatch({ stroke: color });
  };

  const handleStrokeHexChange = (value: string) => {
    setStrokeHexInput(value);
    if (!isValidHexColor(value.trim())) {
      setHexError(ui.errorHexColor);
      return;
    }
    const normalized = normalizeHexColor(value);
    if (!normalized) {
      setHexError(ui.errorHexColor);
      return;
    }
    setHexError(null);
    setStrokeColor(normalized);
    if (selectedId) applySelectedPatch({ stroke: normalized });
  };

  const handleFillColorPick = (color: string) => {
    setFillColor(color);
    if (selectedId) applySelectedPatch({ fill: color });
  };

  const handleStrokeWidthChange = (value: number) => {
    const w = clamp(value, LIMITS.minStrokeWidth, LIMITS.maxStrokeWidth);
    setStrokeWidth(w);
    if (selectedId) applySelectedPatch({ strokeWidth: w });
  };

  const handleStrokeStyleChange = (style: StrokeStyle) => {
    setStrokeStyle(style);
    if (selectedId) applySelectedPatch({ strokeStyle: style });
  };

  const handleOpacityChange = (value: number) => {
    const next = clamp(Math.round(value), LIMITS.minOpacity, LIMITS.maxOpacity);
    setOpacity(next);
    if (selectedId) applySelectedPatch({ opacity: next });
  };

  const handleFontSizeChange = (value: number) => {
    const next = clamp(Math.round(value), LIMITS.minFontSize, LIMITS.maxFontSize);
    setFontSize(next);
    if (selectedElement && selectedElement.type === 'text') {
      applySelectedPatch({ fontSize: next });
    }
  };

  const handleRoughnessChange = (roughness: RoughnessMode) => {
    if (scene.roughness === roughness) return;
    commitScene({ ...scene, roughness });
  };

  const handleBackdropChange = (backdrop: BackdropMode) => {
    if (scene.backdrop === backdrop) return;
    const cfg = BACKDROP_CONFIGS[backdrop];
    commitScene({ ...scene, backdrop });
    if (cfg.dark && strokeColor === '#1e293b') {
      setStrokeColor('#f8fafc');
      setStrokeHexInput('#f8fafc');
    } else if (!cfg.dark && strokeColor === '#f8fafc') {
      setStrokeColor('#1e293b');
      setStrokeHexInput('#1e293b');
    }
  };

  const handlePointerDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const pt = clientToSvgPoint(e.clientX, e.clientY);
    setErrorMessage(null);

    if (tool === 'text') {
      setTextDraft({
        mode: 'create',
        x: pt.x,
        y: clamp(pt.y, fontSize + 6, scene.height - 12),
        value: '',
      });
      return;
    }

    if (tool === 'select') {
      const hit = findTopElementAt(scene.elements, pt.x, pt.y, 10);
      if (hit) {
        setSelectedId(hit.id);
        e.currentTarget.setPointerCapture(e.pointerId);
        setDragState({
          kind: 'move',
          elementId: hit.id,
          origin: pt,
          baseElement: hit,
          moved: false,
        });
      } else {
        setSelectedId(null);
      }
      return;
    }

    if (scene.elements.length >= LIMITS.maxElements) {
      setErrorMessage(ui.statusLimitReached);
      return;
    }

    const id = makeElementId();
    const seed = hashSeed(`${id}-${pt.x}-${pt.y}`);
    const draft: BoardElement = {
      id,
      type: tool,
      x: pt.x,
      y: pt.y,
      w: 0,
      h: 0,
      points: tool === 'pen' ? [pt] : undefined,
      stroke: strokeColor,
      fill: tool === 'rect' || tool === 'diamond' || tool === 'ellipse' ? fillColor : 'none',
      strokeWidth,
      strokeStyle,
      opacity,
      seed,
    };

    e.currentTarget.setPointerCapture(e.pointerId);
    setSelectedId(null);
    setDragState({
      kind: 'draw',
      elementId: id,
      origin: pt,
      draft,
    });
  };

  const handlePointerMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (!dragState) return;
    const pt = clientToSvgPoint(e.clientX, e.clientY);

    if (dragState.kind === 'move') {
      const dx = pt.x - dragState.origin.x;
      const dy = pt.y - dragState.origin.y;
      const orig = scene.elements.find((el) => el.id === dragState.elementId);
      if (!orig) return;
      const moved = moveElement(orig, dx, dy);
      setDragState({
        ...dragState,
        baseElement: moved,
        moved: dragState.moved || Math.hypot(dx, dy) > 1.5,
      });
      return;
    }

    if (dragState.draft.type === 'pen') {
      const pts = dragState.draft.points ?? [];
      const last = pts[pts.length - 1];
      if (last && Math.hypot(pt.x - last.x, pt.y - last.y) < 2) return;
      if (pts.length >= LIMITS.maxPointsPerFreehand) return;
      setDragState({
        ...dragState,
        draft: { ...dragState.draft, points: [...pts, pt] },
      });
      return;
    }

    setDragState({
      ...dragState,
      draft: {
        ...dragState.draft,
        w: round1(pt.x - dragState.origin.x),
        h: round1(pt.y - dragState.origin.y),
      },
    });
  };

  const handlePointerUp = () => {
    if (!dragState) return;
    if (dragState.kind === 'move') {
      if (dragState.moved) {
        commitScene({
          ...scene,
          elements: scene.elements.map((el) =>
            el.id === dragState.elementId ? dragState.baseElement : el,
          ),
        });
      }
      setDragState(null);
      return;
    }

    const finished = normalizeElementGeometry(dragState.draft);
    const isTiny =
      finished.type === 'pen'
        ? (finished.points?.length ?? 0) < 2
        : finished.type === 'line' || finished.type === 'arrow'
          ? Math.hypot(finished.w, finished.h) < 6
          : finished.w < 6 && finished.h < 6;

    if (!isTiny) {
      commitScene({ ...scene, elements: [...scene.elements, finished] });
      setSelectedId(finished.id);
    }
    setDragState(null);
  };

  const handleSvgDoubleClick = (e: ReactMouseEvent<SVGSVGElement>) => {
    const pt = clientToSvgPoint(e.clientX, e.clientY);
    const hit = findTopElementAt(scene.elements, pt.x, pt.y, 10);
    if (hit && hit.type === 'text') {
      setSelectedId(hit.id);
      setTextDraft({
        mode: 'edit',
        elementId: hit.id,
        x: hit.x,
        y: hit.y,
        value: hit.text ?? '',
      });
    }
  };

  const handleCommitTextDraft = () => {
    if (!textDraft) return;
    const trimmed = textDraft.value.trim().slice(0, LIMITS.maxTextLength);
    if (!trimmed) {
      setTextDraft(null);
      return;
    }
    if (textDraft.mode === 'edit' && textDraft.elementId) {
      commitScene({
        ...scene,
        elements: updateElement(scene.elements, textDraft.elementId, {
          text: trimmed,
          fontSize,
        }),
      });
      setSelectedId(textDraft.elementId);
      setTextDraft(null);
      return;
    }
    if (scene.elements.length >= LIMITS.maxElements) {
      setErrorMessage(ui.statusLimitReached);
      setTextDraft(null);
      return;
    }
    const id = makeElementId();
    const newText: BoardElement = {
      id,
      type: 'text',
      x: round1(textDraft.x),
      y: round1(textDraft.y),
      w: round1(trimmed.length * fontSize * 0.58 + 8),
      h: round1(fontSize * 1.28),
      text: trimmed,
      fontSize,
      stroke: strokeColor,
      fill: 'none',
      strokeWidth: 2,
      strokeStyle: 'solid',
      opacity,
      seed: hashSeed(`${id}-${trimmed}`),
    };
    commitScene({ ...scene, elements: [...scene.elements, newText] });
    setSelectedId(id);
    setTextDraft(null);
    setTool('select');
  };

  const handleDownloadSvg = () => {
    const blob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
    triggerDownload(blob, 'quick-sketch-board.svg');
    setStatusMessage(ui.statusExportedSvg);
    setErrorMessage(null);
  };

  const handleDownloadPng = () => {
    const scale = 2;
    const blob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = scene.width * scale;
        canvas.height = scene.height * scale;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(url);
          setErrorMessage(ui.statusPngFailed);
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        canvas.toBlob((pngBlob) => {
          URL.revokeObjectURL(url);
          if (!pngBlob) {
            setErrorMessage(ui.statusPngFailed);
            return;
          }
          triggerDownload(pngBlob, 'quick-sketch-board-2x.png');
          setStatusMessage(ui.statusExportedPng);
          setErrorMessage(null);
        }, 'image/png');
      } catch {
        URL.revokeObjectURL(url);
        setErrorMessage(ui.statusPngFailed);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      setErrorMessage(ui.statusPngFailed);
    };
    img.src = url;
  };

  const handleSaveJson = () => {
    const json = serializeScene(scene);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    triggerDownload(blob, 'quick-sketch-board.json');
    setStatusMessage(ui.statusSavedJson);
    setErrorMessage(null);
  };

  const handleLoadJsonFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > LIMITS.maxJsonBytes) {
      setErrorMessage(ui.errorTooLarge);
      return;
    }
    try {
      const text = await file.text();
      const result = parseAndValidateScene(text);
      if (!result.ok) {
        setErrorMessage(ui[ERROR_LABEL_KEYS[result.code]]);
        return;
      }
      commitScene(result.scene);
      setSelectedId(null);
      setTextDraft(null);
      setErrorMessage(null);
      setStatusMessage(ui.statusLoadedJson);
    } catch {
      setErrorMessage(ui.errorInvalidJson);
    }
  };

  const selectedBounds = selectedElement ? getElementBounds(selectedElement) : null;

  const toolButtonStyle = (active: boolean): CSSProperties => ({
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    paddingBlock: 7,
    paddingInline: 10,
    borderRadius: 10,
    border: active ? '1.5px solid #2563eb' : '1px solid rgba(148, 163, 184, 0.45)',
    background: active ? 'rgba(37, 99, 235, 0.12)' : 'transparent',
    color: active ? '#1d4ed8' : 'inherit',
    fontWeight: active ? 700 : 500,
    fontSize: 13,
    cursor: 'pointer',
    whiteSpace: 'nowrap',
  });

  const swatchStyle = (color: string, active: boolean): CSSProperties => ({
    width: 28,
    height: 28,
    borderRadius: 8,
    border: active ? '2.5px solid #2563eb' : '1.5px solid rgba(100, 116, 139, 0.5)',
    background:
      color === 'none'
        ? 'repeating-conic-gradient(#cbd5e1 0% 25%, #ffffff 0% 50%) 50% / 10px 10px'
        : color,
    cursor: 'pointer',
    boxShadow: active ? '0 0 0 2px rgba(37, 99, 235, 0.25)' : 'none',
    flexShrink: 0,
  });

  const canvasCursor =
    tool === 'select' ? (dragState?.kind === 'move' ? 'grabbing' : 'grab') : tool === 'text' ? 'text' : 'crosshair';

  return (
    <div className="stack" dir={dir}>
      {/* Top Toolbar */}
      <div className="panel" style={{ paddingBlock: 10, paddingInline: 12 }}>
        <div
          className="row"
          style={{
            flexWrap: 'wrap',
            gap: 8,
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div
            role="toolbar"
            aria-label={ui.toolbarLabel}
            style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}
          >
            {TOOL_IDS.map((id) => {
              const active = tool === id;
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setTool(id);
                    if (id !== 'text') setTextDraft(null);
                  }}
                  style={toolButtonStyle(active)}
                >
                  <ToolIcon tool={id} />
                  <span>{ui[TOOL_LABEL_KEYS[id]]}</span>
                </button>
              );
            })}
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
            <button
              type="button"
              className="btn"
              disabled={!canUndo(history)}
              onClick={handleUndo}
              title={ui.undoButton}
            >
              <IconArrowBackUp size={16} aria-hidden />
              <span>{ui.undoButton}</span>
            </button>
            <button
              type="button"
              className="btn"
              disabled={!canRedo(history)}
              onClick={handleRedo}
              title={ui.redoButton}
            >
              <IconRotateClockwise2 size={16} aria-hidden />
              <span>{ui.redoButton}</span>
            </button>
            <button
              type="button"
              className="btn"
              onClick={handleLoadSample}
            >
              <IconRefresh size={16} aria-hidden />
              <span>{ui.loadSampleButton}</span>
            </button>
            <button
              type="button"
              className="btn"
              disabled={scene.elements.length === 0}
              onClick={handleClearBoard}
            >
              <IconEraser size={16} aria-hidden />
              <span>{ui.clearBoardButton}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Interactive Vector Whiteboard Canvas */}
      <div
        className="panel"
        style={{
          padding: 10,
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            borderRadius: 12,
            border: '1px solid rgba(100, 116, 139, 0.35)',
            overflow: 'hidden',
            background: backdropCfg.bg,
          }}
        >
          <svg
            ref={svgRef}
            viewBox={`0 0 ${previewScene.width} ${previewScene.height}`}
            width={previewScene.width}
            height={previewScene.height}
            role="img"
            aria-label={ui.canvasAriaLabel}
            style={{
              display: 'block',
              width: '100%',
              height: 'auto',
              cursor: canvasCursor,
              touchAction: 'none',
              userSelect: 'none',
            }}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onDoubleClick={handleSvgDoubleClick}
          >
            {(previewScene.backdrop === 'dot-grid' ||
              previewScene.backdrop === 'square-grid' ||
              previewScene.backdrop === 'blueprint') && (
              <defs>
                {previewScene.backdrop === 'dot-grid' ? (
                  <pattern id="wb-live-grid" width="24" height="24" patternUnits="userSpaceOnUse">
                    <circle cx="12" cy="12" r="1.35" fill={backdropCfg.patternColor} />
                  </pattern>
                ) : (
                  <pattern id="wb-live-grid" width="32" height="32" patternUnits="userSpaceOnUse">
                    <path
                      d="M 32 0 L 0 0 0 32"
                      fill="none"
                      stroke={backdropCfg.patternColor}
                      strokeWidth="1"
                      strokeOpacity={previewScene.backdrop === 'blueprint' ? '0.65' : '0.9'}
                    />
                  </pattern>
                )}
              </defs>
            )}

            <rect
              x="0"
              y="0"
              width={previewScene.width}
              height={previewScene.height}
              fill={backdropCfg.bg}
            />
            {(previewScene.backdrop === 'dot-grid' ||
              previewScene.backdrop === 'square-grid' ||
              previewScene.backdrop === 'blueprint') && (
              <rect
                x="0"
                y="0"
                width={previewScene.width}
                height={previewScene.height}
                fill="url(#wb-live-grid)"
              />
            )}

            {previewScene.elements.map((el) => {
              const dash = getStrokeDasharray(el.strokeStyle, el.strokeWidth);
              const elOpacity = round1(el.opacity / 100);
              if (el.type === 'text') {
                const size = el.fontSize ?? 20;
                const lines = (el.text ?? '').split('\n');
                return (
                  <text
                    key={el.id}
                    x={el.x}
                    y={el.y}
                    fill={el.stroke}
                    fontFamily={fontFamily}
                    fontSize={size}
                    fontWeight={600}
                    opacity={elOpacity}
                    style={{ fontVariantNumeric: 'tabular-nums' }}
                  >
                    {lines.length === 1
                      ? lines[0]
                      : lines.map((ln, idx) => (
                          <tspan key={idx} x={el.x} dy={idx === 0 ? 0 : round1(size * 1.28)}>
                            {ln}
                          </tspan>
                        ))}
                  </text>
                );
              }
              const paths = buildElementPaths(el, previewScene.roughness);
              const hasFill = el.fill !== 'none' && paths.fillPath.length > 0;
              return (
                <g key={el.id} opacity={elOpacity}>
                  {hasFill && <path d={paths.fillPath} fill={el.fill} stroke="none" />}
                  {paths.primary && (
                    <path
                      d={paths.primary}
                      fill="none"
                      stroke={el.stroke}
                      strokeWidth={el.strokeWidth}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeDasharray={dash}
                    />
                  )}
                  {paths.secondary && (
                    <path
                      d={paths.secondary}
                      fill="none"
                      stroke={el.stroke}
                      strokeWidth={round1(Math.max(1, el.strokeWidth * 0.6))}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeDasharray={dash}
                      opacity={0.45}
                    />
                  )}
                </g>
              );
            })}

            {selectedBounds && (
              <g pointerEvents="none">
                <rect
                  x={selectedBounds.x - 6}
                  y={selectedBounds.y - 6}
                  width={Math.max(12, selectedBounds.w + 12)}
                  height={Math.max(12, selectedBounds.h + 12)}
                  fill="none"
                  stroke={backdropCfg.selectionColor}
                  strokeWidth={1.75}
                  strokeDasharray="6 4"
                  rx={4}
                />
                {[
                  [selectedBounds.x - 6, selectedBounds.y - 6],
                  [selectedBounds.x + selectedBounds.w + 6, selectedBounds.y - 6],
                  [selectedBounds.x - 6, selectedBounds.y + selectedBounds.h + 6],
                  [
                    selectedBounds.x + selectedBounds.w + 6,
                    selectedBounds.y + selectedBounds.h + 6,
                  ],
                ].map(([cx, cy], idx) => (
                  <circle
                    key={idx}
                    cx={cx}
                    cy={cy}
                    r={4}
                    fill="#ffffff"
                    stroke={backdropCfg.selectionColor}
                    strokeWidth={1.75}
                  />
                ))}
              </g>
            )}
          </svg>
        </div>

        {/* Inline text placement bar */}
        {textDraft && (
          <div
            className="row"
            style={{
              marginTop: 10,
              gap: 8,
              flexWrap: 'wrap',
              alignItems: 'center',
            }}
          >
            <label className="row" style={{ flex: '1 1 220px', gap: 8, alignItems: 'center' }}>
              <strong style={{ whiteSpace: 'nowrap', fontSize: 13 }}>{ui.textDialogTitle}</strong>
              <input
                ref={textInputRef}
                type="text"
                maxLength={LIMITS.maxTextLength}
                value={textDraft.value}
                placeholder={ui.textPromptPlaceholder}
                onChange={(e) => setTextDraft({ ...textDraft, value: e.target.value })}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleCommitTextDraft();
                  } else if (e.key === 'Escape') {
                    setTextDraft(null);
                  }
                }}
                style={{ flex: 1, minWidth: 160 }}
              />
            </label>
            <div className="actions">
              <button type="button" className="btn primary" onClick={handleCommitTextDraft}>
                {ui.addTextButton}
              </button>
              <button type="button" className="btn" onClick={() => setTextDraft(null)}>
                {ui.cancelTextButton}
              </button>
            </div>
          </div>
        )}

        <p className="meta" style={{ marginTop: 8, marginBottom: 0 }}>
          {ui.doubleClickHint}
        </p>
      </div>

      {/* Status & Validation Alert Banner */}
      {errorMessage ? (
        <div
          role="alert"
          className="panel"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            paddingBlock: 10,
            paddingInline: 14,
            borderColor: 'rgba(220, 38, 38, 0.5)',
            background: 'rgba(220, 38, 38, 0.08)',
            color: '#991b1b',
            fontWeight: 600,
          }}
        >
          <IconAlertTriangle size={18} aria-hidden />
          <span>{errorMessage}</span>
        </div>
      ) : (
        <div
          role="status"
          aria-live="polite"
          className="meta"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            paddingInline: 4,
          }}
        >
          <IconCheck size={16} aria-hidden />
          <span>{statusMessage}</span>
        </div>
      )}

      {/* Inspector & Export Panels */}
      <div className="split">
        {/* Styling Panel */}
        <section className="panel stack" aria-label={ui.boardGroup}>
          <div className="row" style={{ gap: 8, alignItems: 'center' }}>
            <IconPalette size={18} aria-hidden />
            <strong>{ui.boardGroup}</strong>
          </div>

          <div className="stack" style={{ gap: 6 }}>
            <span className="meta">{ui.roughnessLabel}</span>
            <div className="actions">
              {ROUGHNESS_MODES.map((mode) => (
                <button
                  key={mode}
                  type="button"
                  className={scene.roughness === mode ? 'btn primary' : 'btn'}
                  aria-pressed={scene.roughness === mode}
                  onClick={() => handleRoughnessChange(mode)}
                >
                  {mode === 'rough' && <IconSparkles size={15} aria-hidden />}
                  <span>{ui[ROUGHNESS_LABEL_KEYS[mode]]}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="stack" style={{ gap: 6 }}>
            <span className="meta">{ui.backdropLabel}</span>
            <div className="actions">
              {BACKDROP_MODES.map((mode) => {
                const cfg = BACKDROP_CONFIGS[mode];
                const active = scene.backdrop === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    className={active ? 'btn primary' : 'btn'}
                    aria-pressed={active}
                    onClick={() => handleBackdropChange(mode)}
                  >
                    <span
                      aria-hidden="true"
                      style={{
                        width: 12,
                        height: 12,
                        borderRadius: 3,
                        background: cfg.bg,
                        border: '1px solid rgba(100, 116, 139, 0.6)',
                        display: 'inline-block',
                      }}
                    />
                    <span>{ui[BACKDROP_LABEL_KEYS[mode]]}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="stack" style={{ gap: 6 }}>
            <span className="meta">{ui.strokeColorLabel}</span>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
              {STROKE_PALETTE.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  aria-label={hex}
                  aria-pressed={strokeColor === hex}
                  onClick={() => handleStrokeColorPick(hex)}
                  style={swatchStyle(hex, strokeColor === hex)}
                />
              ))}
            </div>
            <label className="row" style={{ gap: 8, alignItems: 'center', marginTop: 2 }}>
              <span className="meta" style={{ whiteSpace: 'nowrap' }}>
                {ui.strokeHexLabel}
              </span>
              <input
                type="text"
                dir="ltr"
                value={strokeHexInput}
                onChange={(e) => handleStrokeHexChange(e.target.value)}
                maxLength={7}
                style={{ width: 112 }}
              />
            </label>
            {hexError && (
              <p role="alert" className="meta" style={{ color: '#b91c1c', margin: 0 }}>
                {hexError}
              </p>
            )}
          </div>

          <div className="stack" style={{ gap: 6 }}>
            <span className="meta">{ui.fillColorLabel}</span>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
              {FILL_PALETTE.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  aria-label={hex === 'none' ? ui.fillNone : hex}
                  aria-pressed={fillColor === hex}
                  onClick={() => handleFillColorPick(hex)}
                  style={swatchStyle(hex, fillColor === hex)}
                />
              ))}
            </div>
          </div>

          <Range
            label={ui.strokeWidthLabel}
            value={strokeWidth}
            min={LIMITS.minStrokeWidth}
            max={LIMITS.maxStrokeWidth}
            step={1}
            unit={` ${ui.pxUnit}`}
            onChange={handleStrokeWidthChange}
          />

          <div className="stack" style={{ gap: 6 }}>
            <span className="meta">{ui.strokeStyleLabel}</span>
            <div className="actions">
              {STROKE_STYLES.map((style) => (
                <button
                  key={style}
                  type="button"
                  className={strokeStyle === style ? 'btn primary' : 'btn'}
                  aria-pressed={strokeStyle === style}
                  onClick={() => handleStrokeStyleChange(style)}
                >
                  {ui[STROKE_STYLE_KEYS[style]]}
                </button>
              ))}
            </div>
          </div>

          <Range
            label={`${ui.opacityLabel} (${formatPercent(lang, opacity / 100)})`}
            value={opacity}
            min={LIMITS.minOpacity}
            max={LIMITS.maxOpacity}
            step={5}
            unit="%"
            onChange={handleOpacityChange}
          />

          {(tool === 'text' || selectedElement?.type === 'text') && (
            <div className="stack" style={{ gap: 8 }}>
              <Range
                label={ui.fontSizeLabel}
                value={fontSize}
                min={LIMITS.minFontSize}
                max={LIMITS.maxFontSize}
                step={1}
                unit={` ${ui.pxUnit}`}
                onChange={handleFontSizeChange}
              />
              {selectedElement?.type === 'text' && (
                <label className="stack" style={{ gap: 4 }}>
                  <span className="meta">{ui.textContentLabel}</span>
                  <input
                    type="text"
                    maxLength={LIMITS.maxTextLength}
                    value={selectedElement.text ?? ''}
                    onChange={(e) => applySelectedPatch({ text: e.target.value })}
                  />
                </label>
              )}
            </div>
          )}
        </section>

        {/* Actions, Export & Stats Panel */}
        <section className="panel stack" aria-label={ui.exportGroup}>
          <div className="row" style={{ gap: 8, alignItems: 'center' }}>
            <IconStack2 size={18} aria-hidden />
            <strong>{ui.actionsGroup}</strong>
          </div>

          <p className="meta" style={{ margin: 0 }}>
            {selectedElement
              ? `${ui.selectionActive}: ${ui[TOOL_LABEL_KEYS[selectedElement.type]]}`
              : ui.selectionNone}
          </p>

          <div className="actions">
            <button
              type="button"
              className="btn"
              disabled={!selectedElement}
              onClick={handleDuplicateSelected}
            >
              <IconCopy size={16} aria-hidden />
              <span>{ui.duplicateButton}</span>
            </button>
            <button
              type="button"
              className="btn"
              disabled={!selectedElement}
              onClick={handleDeleteSelected}
            >
              <IconTrash size={16} aria-hidden />
              <span>{ui.deleteButton}</span>
            </button>
            <button
              type="button"
              className="btn"
              disabled={!selectedElement}
              onClick={handleBringForward}
            >
              <IconArrowUp size={16} aria-hidden />
              <span>{ui.bringForwardButton}</span>
            </button>
            <button
              type="button"
              className="btn"
              disabled={!selectedElement}
              onClick={handleSendBackward}
            >
              <IconArrowDown size={16} aria-hidden />
              <span>{ui.sendBackwardButton}</span>
            </button>
          </div>

          <hr style={{ border: 0, borderTop: '1px solid rgba(148, 163, 184, 0.3)', margin: 0 }} />

          <div className="row" style={{ gap: 8, alignItems: 'center' }}>
            <IconDownload size={18} aria-hidden />
            <strong>{ui.exportGroup}</strong>
          </div>

          <label className="row" style={{ gap: 8, alignItems: 'center', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={transparentExport}
              onChange={(e) => setTransparentExport(e.target.checked)}
            />
            <span className="meta">{ui.transparentExportLabel}</span>
          </label>

          <div className="actions">
            <button type="button" className="btn primary" onClick={handleDownloadSvg}>
              <IconDownload size={16} aria-hidden />
              <span>{ui.downloadSvgButton}</span>
            </button>
            <button type="button" className="btn primary" onClick={handleDownloadPng}>
              <IconPhoto size={16} aria-hidden />
              <span>{ui.downloadPngButton}</span>
            </button>
            <Copy text={svgMarkup} common={common}>
              {ui.copySvgButton}
            </Copy>
          </div>

          <div className="actions">
            <button type="button" className="btn" onClick={handleSaveJson}>
              <IconFileCode size={16} aria-hidden />
              <span>{ui.saveJsonButton}</span>
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => fileInputRef.current?.click()}
            >
              <IconUpload size={16} aria-hidden />
              <span>{ui.loadJsonButton}</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleLoadJsonFile}
              style={{ display: 'none' }}
            />
          </div>

          <hr style={{ border: 0, borderTop: '1px solid rgba(148, 163, 184, 0.3)', margin: 0 }} />

          <div className="pair" aria-label={ui.statsGroup}>
            <div className="stat">
              <span>{ui.statElements}</span>
              <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                {formatNumber(lang, stats.elementCount, { maximumFractionDigits: 0 })}
              </strong>
            </div>
            <div className="stat">
              <span>{ui.statCanvas}</span>
              <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                {`${SCENE_WIDTH} × ${SCENE_HEIGHT} ${ui.pxUnit}`}
              </strong>
            </div>
            <div className="stat">
              <span>{ui.statSvgSize}</span>
              <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                {formatStatBytes(lang, stats.svgBytes, ui.bytesUnit)}
              </strong>
            </div>
            <div className="stat">
              <span>{ui.statJsonSize}</span>
              <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                {formatStatBytes(lang, stats.jsonBytes, ui.bytesUnit)}
              </strong>
            </div>
          </div>

          <div className="stack" style={{ gap: 4 }}>
            <div className="row" style={{ gap: 6, alignItems: 'center' }}>
              <IconKeyboard size={16} aria-hidden />
              <strong style={{ fontSize: 13 }}>{ui.shortcutsHeading}</strong>
            </div>
            <p className="meta" style={{ margin: 0, lineHeight: 1.5 }}>
              {ui.shortcutsHint}
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
