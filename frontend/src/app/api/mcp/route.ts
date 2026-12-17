import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js';
import { z } from 'zod';
import {
  canvasCommandBus,
  type RipCanvasCommand
} from '@/lib/mcp/canvasCommandBus';
import { PHOTO_LAYOUT_PRESETS } from '@/lib/rip/photoLayouts';

export const dynamic = 'force-dynamic';

const EPSON_API_BASE = `${(
  process.env.EPSON_API_SERVER_URL || 'http://localhost:3000'
).replace(/\/+$/, '')}/api`;

async function callEpsonBackend(path: string, init?: RequestInit) {
  const response = await fetch(`${EPSON_API_BASE}${path}`, {
    ...init,
    cache: 'no-store'
  });
  const payload = await response.json().catch(() => null);
  return { ok: response.ok, status: response.status, payload };
}

function textResult(data: unknown) {
  return {
    content: [{ type: 'text' as const, text: JSON.stringify(data, null, 2) }]
  };
}

function dispatchCanvasCommand(command: RipCanvasCommand) {
  const result = canvasCommandBus.publish(command);
  return textResult({
    dispatched: true,
    deliveredToClients: result.deliveredToClients,
    commandId: result.envelope.id,
    command: result.envelope.command
  });
}

function createRipMcpServer() {
  const server = new McpServer({
    name: 'acrorip-web-studio-mcp',
    version: '1.0.0'
  });

  // --- Live Canvas Control Tools (via SSE) ---
  server.tool(
    'load_sample_artwork',
    'Load the built-in sample DTF artwork onto the live AcroRIP browser canvas.',
    {},
    async () =>
      dispatchCanvasCommand({ type: 'load_sample_artwork', payload: {} })
  );

  server.tool(
    'load_image_url',
    'Load an image from a URL or data URI onto the live AcroRIP browser canvas.',
    {
      url: z.string().min(1),
      name: z.string().optional()
    },
    async ({ url, name }) =>
      dispatchCanvasCommand({ type: 'load_image_url', payload: { url, name } })
  );

  server.tool(
    'update_artwork_transform',
    'Move, resize, rotate, mirror, or toggle visibility of the selected artwork on the live canvas.',
    {
      xMm: z.number().optional(),
      yMm: z.number().optional(),
      widthMm: z.number().min(5).optional(),
      heightMm: z.number().min(5).optional(),
      rotationDeg: z.union([z.literal(0), z.literal(90), z.literal(180), z.literal(270)]).optional(),
      mirrorX: z.boolean().optional(),
      mirrorY: z.boolean().optional(),
      visible: z.boolean().optional()
    },
    async (payload) =>
      dispatchCanvasCommand({ type: 'update_artwork_transform', payload })
  );

  server.tool(
    'update_color_settings',
    'Adjust CMYK ink limits, tone curves, ICC preset, or halftone dithering on the live canvas.',
    {
      cyan: z.number().min(0).max(100).optional(),
      magenta: z.number().min(0).max(100).optional(),
      yellow: z.number().min(0).max(100).optional(),
      black: z.number().min(0).max(100).optional(),
      inkDensity: z.number().min(20).max(100).optional(),
      brightness: z.number().min(-50).max(50).optional(),
      contrast: z.number().min(-50).max(50).optional(),
      saturation: z.number().min(-50).max(50).optional(),
      gamma: z.number().min(0.5).max(2.2).optional(),
      iccPreset: z.enum(['srgb', 'dtf-vibrant', 'dtg-cotton', 'uv-gloss']).optional(),
      ditherMode: z.enum(['contone', 'floyd-steinberg', 'am-halftone']).optional()
    },
    async (payload) =>
      dispatchCanvasCommand({ type: 'update_color_settings', payload })
  );

  server.tool(
    'update_white_settings',
    'Configure White Underbase mode, white ink density %, and choke edge shrink (px) on the live canvas.',
    {
      underbaseMode: z.enum(['none', 'under-color', 'gradient', 'fill-all']).optional(),
      whiteDensity: z.number().min(0).max(100).optional(),
      chokePx: z.number().int().min(0).max(6).optional(),
      highlightWhiteOverlay: z.boolean().optional()
    },
    async (payload) =>
      dispatchCanvasCommand({ type: 'update_white_settings', payload })
  );

  server.tool(
    'update_printer_settings',
    'Update Epson Connect V2 print settings (paperSize, paperType, printQuality, copies, etc.) in the UI.',
    {
      printMode: z.enum(['document', 'photo']).optional(),
      paperSize: z.string().optional(),
      paperType: z.string().optional(),
      paperSource: z.string().optional(),
      printQuality: z.enum(['draft', 'normal', 'high']).optional(),
      colorMode: z.enum(['color', 'mono']).optional(),
      borderless: z.boolean().optional(),
      copies: z.number().int().min(1).max(99).optional(),
      exportDpi: z.union([z.literal(150), z.literal(300), z.literal(600)]).optional(),
      directPrintFormat: z.enum(['png', 'jpeg', 'pdf']).optional(),
      printPassMode: z.enum(['composite', 'two-pass']).optional()
    },
    async (payload) =>
      dispatchCanvasCommand({
        type: 'update_printer_settings',
        payload: payload as Extract<
          RipCanvasCommand,
          { type: 'update_printer_settings' }
        >['payload']
      })
  );

  server.tool(
    'set_view_mode',
    'Switch the live canvas view between combined, color, and white underbase mask.',
    {
      viewMode: z.enum(['combined', 'color', 'white'])
    },
    async ({ viewMode }) =>
      dispatchCanvasCommand({ type: 'set_view_mode', payload: { viewMode } })
  );

  server.tool(
    'set_substrate',
    'Switch the platen substrate preview (dtf-film, black-garment, white-garment, uv-clear).',
    {
      substrate: z.enum(['dtf-film', 'black-garment', 'white-garment', 'uv-clear'])
    },
    async ({ substrate }) =>
      dispatchCanvasCommand({ type: 'set_substrate', payload: { substrate } })
  );

  server.tool(
    'auto_tile_artwork',
    'Repeat/nest the selected artwork across the media sheet in a grid.',
    {
      rows: z.number().int().min(1).max(15).optional(),
      cols: z.number().int().min(1).max(15).optional(),
      gapXMm: z.number().min(0).optional(),
      gapYMm: z.number().min(0).optional()
    },
    async (payload) =>
      dispatchCanvasCommand({ type: 'auto_tile_artwork', payload })
  );

  server.tool(
    'trigger_rip_print',
    'Trigger RIP & PRINT on the connected browser studio to render and submit the sheet to Epson Connect.',
    {},
    async () => dispatchCanvasCommand({ type: 'trigger_rip_print', payload: {} })
  );

  server.tool(
    'smart_duplicate',
    'Run Canva-style Smart Duplicate (Cmd+D step-and-repeat) on the currently selected layer or group.',
    {},
    async () => dispatchCanvasCommand({ type: 'smart_duplicate', payload: {} })
  );

  server.tool(
    'group_layers',
    'Group the currently selected layers together (Cmd+G).',
    {},
    async () => dispatchCanvasCommand({ type: 'group_layers', payload: {} })
  );

  server.tool(
    'ungroup_layers',
    'Ungroup the currently selected layer group (Cmd+Shift+G).',
    {},
    async () => dispatchCanvasCommand({ type: 'ungroup_layers', payload: {} })
  );

  server.tool(
    'select_all_layers',
    'Select all visible artwork layers on the platen (Cmd+A).',
    {},
    async () => dispatchCanvasCommand({ type: 'select_all_layers', payload: {} })
  );

  server.tool(
    'toggle_lock_layer',
    'Lock or unlock the currently selected layer(s) (Cmd+Shift+L).',
    {},
    async () => dispatchCanvasCommand({ type: 'toggle_lock_layer', payload: {} })
  );

  server.tool(
    'reorder_layer',
    'Change z-order of selected layer(s): front, back, forward, or backward.',
    {
      direction: z.enum(['front', 'back', 'forward', 'backward'])
    },
    async ({ direction }) =>
      dispatchCanvasCommand({ type: 'reorder_layer', payload: { direction } })
  );

  server.tool(
    'undo_canvas',
    'Undo the last canvas edit (Cmd+Z).',
    {},
    async () => dispatchCanvasCommand({ type: 'undo_canvas', payload: {} })
  );

  server.tool(
    'redo_canvas',
    'Redo the last undone canvas edit (Cmd+Shift+Z).',
    {},
    async () => dispatchCanvasCommand({ type: 'redo_canvas', payload: {} })
  );

  server.tool(
    'export_rip_sheet',
    'Trigger direct file export from the live canvas in PDF, JPEG, PNG, SVG, PSD, or white-mask format.',
    {
      format: z.enum(['pdf', 'jpeg', 'png', 'svg', 'psd', 'white-mask'])
    },
    async ({ format }) =>
      dispatchCanvasCommand({ type: 'export_rip_sheet', payload: { format } })
  );

  server.tool(
    'save_work_template',
    'Save the current canvas artworks and RIP settings as a named Work Template.',
    {
      name: z.string().min(1)
    },
    async ({ name }) =>
      dispatchCanvasCommand({ type: 'save_work_template', payload: { name } })
  );

  server.tool(
    'load_work_template',
    'Load a saved Work Template by name or ID onto the live canvas.',
    {
      nameOrId: z.string().min(1)
    },
    async ({ nameOrId }) =>
      dispatchCanvasCommand({
        type: 'load_work_template',
        payload: { nameOrId }
      })
  );

  server.tool(
    'duplicate_work_template',
    'Duplicate a saved Work Template by name or ID.',
    {
      nameOrId: z.string().min(1)
    },
    async ({ nameOrId }) =>
      dispatchCanvasCommand({
        type: 'duplicate_work_template',
        payload: { nameOrId }
      })
  );

  server.tool(
    'rename_work_template',
    'Rename a saved Work Template by name or ID.',
    {
      nameOrId: z.string().min(1),
      newName: z.string().min(1)
    },
    async ({ nameOrId, newName }) =>
      dispatchCanvasCommand({
        type: 'rename_work_template',
        payload: { nameOrId, newName }
      })
  );

  server.tool(
    'list_photo_layouts',
    'List all available Photo Layout collage/grid preset IDs, categories, and slot counts.',
    {
      category: z
        .enum(['all', '2-slot', '3-slot', '4-slot', 'multi-grid', 'checkerboard'])
        .optional()
    },
    async ({ category }) => {
      const presets =
        !category || category === 'all'
          ? PHOTO_LAYOUT_PRESETS
          : PHOTO_LAYOUT_PRESETS.filter((p) => p.category === category);
      return textResult({
        count: presets.length,
        presets: presets.map((p) => ({
          id: p.id,
          name: p.name,
          category: p.category,
          slotCount: p.slots.length
        }))
      });
    }
  );

  server.tool(
    'apply_photo_layout',
    'Arrange loaded artworks into an Epson Photo+ style collage/grid layout, or create empty locked Canva-style image placers (createEmptyPlacers: true).',
    {
      layoutId: z.string().min(1),
      marginMm: z.number().min(0).max(30).optional(),
      gapMm: z.number().min(0).max(25).optional(),
      createEmptyPlacers: z.boolean().optional(),
      lockPlacers: z.boolean().optional()
    },
    async ({ layoutId, marginMm, gapMm, createEmptyPlacers, lockPlacers }) =>
      dispatchCanvasCommand({
        type: 'apply_photo_layout',
        payload: { layoutId, marginMm, gapMm, createEmptyPlacers, lockPlacers }
      })
  );

  server.tool(
    'set_placer_crop',
    'Resize (scale) or pan (offsetX/offsetY) the image inside the currently selected locked Photo Layout placer, keeping overflow clipped.',
    {
      scale: z.number().min(0.4).max(5).optional(),
      offsetX: z.number().min(-2).max(2).optional(),
      offsetY: z.number().min(-2).max(2).optional(),
      reset: z.boolean().optional()
    },
    async ({ scale, offsetX, offsetY, reset }) =>
      dispatchCanvasCommand({
        type: 'set_placer_crop',
        payload: { scale, offsetX, offsetY, reset }
      })
  );

  // --- Direct Epson Connect V2 Backend Tools ---
  server.tool(
    'get_printer_auth_status',
    'Check Epson Connect V2 OAuth authentication status.',
    {},
    async () => textResult(await callEpsonBackend('/auth/status'))
  );

  server.tool(
    'get_printer_device_info',
    'Get connected Epson printer productName, serialNumber, and connection status.',
    {},
    async () => textResult(await callEpsonBackend('/printing/device'))
  );

  server.tool(
    'get_printer_capabilities',
    'Get supported paper sizes, types, and qualities for document, photo, or default mode.',
    {
      mode: z.enum(['document', 'photo', 'default']).default('document')
    },
    async ({ mode }) =>
      textResult(
        await callEpsonBackend(
          `/printing/capabilities?mode=${encodeURIComponent(mode)}`
        )
      )
  );

  server.tool(
    'get_print_job_status',
    'Poll status of an Epson Connect print job by jobId.',
    {
      jobId: z.string().min(1)
    },
    async ({ jobId }) =>
      textResult(
        await callEpsonBackend(`/printing/jobs/${encodeURIComponent(jobId)}`)
      )
  );

  server.tool(
    'cancel_print_job',
    'Cancel a queued Epson Connect print job by jobId.',
    {
      jobId: z.string().min(1)
    },
    async ({ jobId }) =>
      textResult(
        await callEpsonBackend(
          `/printing/jobs/${encodeURIComponent(jobId)}/action`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'cancel' })
          }
        )
      )
  );

  return server;
}

async function handleMcpRequest(request: Request) {
  const server = createRipMcpServer();
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true
  });

  const accept = request.headers.get('accept') || '';
  let normalizedRequest = request;
  if (!accept.includes('text/event-stream') || !accept.includes('application/json')) {
    const headers = new Headers(request.headers);
    headers.set('accept', 'application/json, text/event-stream');
    normalizedRequest = new Request(request, { headers });
  }

  await server.connect(transport);
  return transport.handleRequest(normalizedRequest);
}

export async function POST(request: Request) {
  return handleMcpRequest(request);
}

export async function GET(request: Request) {
  return handleMcpRequest(request);
}

export async function DELETE(request: Request) {
  return handleMcpRequest(request);
}
