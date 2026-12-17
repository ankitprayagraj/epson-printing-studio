import {
  ALLOWED_PRINTABLE_EXTENSIONS,
  CALLBACK_JOB_STATUSES,
  CALLBACK_PRINT_TYPES,
  CAPABILITY_MODES,
  COLOR_MODES,
  DOUBLE_SIDED_MODES,
  PAPER_SIZES,
  PAPER_SOURCES,
  PAPER_TYPES,
  PRINT_JOB_ACTIONS,
  PRINT_JOB_STATUSES,
  PRINT_MODES,
  PRINT_QUALITIES
} from '../config/epsonConstants.js';

const errorResponseSchema = {
  type: 'object',
  properties: {
    success: { type: 'boolean', example: false },
    message: { type: 'string', example: 'Request validation failed.' },
    error: {
      type: 'object',
      properties: {
        code: { type: 'string', example: 'validation_error' },
        details: { nullable: true }
      }
    }
  }
};

function jsonResponse(description, dataSchema, exampleData) {
  return {
    description,
    content: {
      'application/json': {
        schema: {
          type: 'object',
          properties: {
            success: { type: 'boolean', example: true },
            message: { type: 'string' },
            data: dataSchema
          }
        },
        ...(exampleData ? { example: exampleData } : {})
      }
    }
  };
}

function errorRef(description) {
  return {
    description,
    content: {
      'application/json': {
        schema: { $ref: '#/components/schemas/ErrorResponse' }
      }
    }
  };
}

export const openApiSpecification = {
  openapi: '3.0.3',
  info: {
    title: 'Epson Connect V2 Control API',
    version: '1.0.0',
    description:
      'Node.js REST API wrapping **EpsonConnect V2 API Specification v2.0**.\n\n' +
      '### Execution Phases\n' +
      '- **Phase 1 (Active):** OAuth 2.0 Authentication & Immediate Printing\n' +
      '- **Phase 2 (Planned):** Schedule Printing (`/api/scheduling/*`)\n' +
      '- **Phase 3 (Planned):** Scanning Destinations & Multipart Receiver (`/api/scanning/*`)\n\n' +
      '### Quick Start in Swagger\n' +
      '1. Call `GET /api/auth/authorize` and open the returned `authorizeUrl` in your browser.\n' +
      '2. Sign in to Epson Connect and authorize your printer (redirects to `/api/auth/callback`).\n' +
      '3. Verify connection via `GET /api/auth/status` and `GET /api/printing/device`.\n' +
      `4. Upload & print a file in one request via \`POST /api/printing/print\` (supports: ${ALLOWED_PRINTABLE_EXTENSIONS.join(', ')}, max 20 MB).`
  },
  servers: [
    {
      url: '/',
      description: 'Current API Host'
    }
  ],
  tags: [
    { name: 'Health', description: 'Service health and active phase status' },
    { name: 'Auth', description: 'Epson Connect OAuth 2.0 device and application authentication' },
    {
      name: 'Printing - Device & Capabilities',
      description: 'Query printer device state, capabilities, and default settings'
    },
    {
      name: 'Printing - Jobs',
      description: 'One-shot printing and step-by-step Epson Connect V2 job lifecycle'
    },
    {
      name: 'Printing - Notifications',
      description: 'Manage Epson print job callback notifications and inspect webhook events'
    }
  ],
  components: {
    schemas: {
      ErrorResponse: errorResponseSchema,
      PrintSettings: {
        type: 'object',
        required: [
          'paperSize',
          'paperType',
          'borderless',
          'printQuality',
          'paperSource',
          'colorMode'
        ],
        properties: {
          paperSize: { type: 'string', enum: PAPER_SIZES, example: 'ps_a4' },
          paperType: { type: 'string', enum: PAPER_TYPES, example: 'pt_plainpaper' },
          borderless: { type: 'boolean', example: false },
          printQuality: { type: 'string', enum: PRINT_QUALITIES, example: 'normal' },
          paperSource: { type: 'string', enum: PAPER_SOURCES, example: 'auto' },
          colorMode: { type: 'string', enum: COLOR_MODES, example: 'color' },
          doubleSided: { type: 'string', enum: DOUBLE_SIDED_MODES, example: 'none' },
          reverseOrder: { type: 'boolean', example: false },
          copies: { type: 'integer', minimum: 1, maximum: 99, example: 1 },
          collate: { type: 'boolean', example: true }
        }
      },
      PartialPrintSettings: {
        type: 'object',
        properties: {
          paperSize: { type: 'string', enum: PAPER_SIZES },
          paperType: { type: 'string', enum: PAPER_TYPES },
          borderless: { type: 'boolean' },
          printQuality: { type: 'string', enum: PRINT_QUALITIES },
          paperSource: { type: 'string', enum: PAPER_SOURCES },
          colorMode: { type: 'string', enum: COLOR_MODES },
          doubleSided: { type: 'string', enum: DOUBLE_SIDED_MODES },
          reverseOrder: { type: 'boolean' },
          copies: { type: 'integer', minimum: 1, maximum: 99 },
          collate: { type: 'boolean' }
        }
      },
      CreatePrintJobRequest: {
        type: 'object',
        required: ['jobName', 'printMode'],
        properties: {
          jobName: { type: 'string', minLength: 1, maxLength: 256, example: 'invoice.pdf' },
          printMode: { type: 'string', enum: PRINT_MODES, example: 'document' },
          printSettings: { $ref: '#/components/schemas/PrintSettings' }
        }
      },
      DuplicatePrintJobRequest: {
        type: 'object',
        required: ['fromJobId'],
        properties: {
          fromJobId: { type: 'string', example: '886ba15084e744c98d9913786bbaf1ac' },
          jobName: { type: 'string', minLength: 1, maxLength: 256, example: 'invoice-copy.pdf' },
          printSettings: { $ref: '#/components/schemas/PartialPrintSettings' }
        }
      }
    }
  },
  paths: {
    '/api/health': {
      get: {
        tags: ['Health'],
        summary: 'Health check',
        responses: {
          200: jsonResponse('Service is healthy', { type: 'object' })
        }
      }
    },
    '/api/auth/authorize': {
      get: {
        tags: ['Auth'],
        summary: 'Generate Epson Connect OAuth 2.0 authorization URL',
        parameters: [
          {
            name: 'state',
            in: 'query',
            schema: { type: 'string' },
            description: 'Optional CSRF state parameter'
          },
          {
            name: 'redirect_uri',
            in: 'query',
            schema: { type: 'string', format: 'uri' },
            description: 'Override configured EPSON_REDIRECT_URI'
          },
          {
            name: 'redirect',
            in: 'query',
            schema: { type: 'string', enum: ['false', 'true'], default: 'false' },
            description: 'Set true to issue a 302 redirect directly to Epson Connect'
          }
        ],
        responses: {
          200: jsonResponse('Authorization URL generated', {
            type: 'object',
            properties: {
              authorizeUrl: { type: 'string', format: 'uri' },
              redirectUri: { type: 'string', format: 'uri' },
              scope: { type: 'string', example: 'device' },
              state: { type: 'string' }
            }
          }),
          302: { description: 'Redirects browser to Epson Connect login page when redirect=true' }
        }
      }
    },
    '/api/auth/callback': {
      get: {
        tags: ['Auth'],
        summary: 'OAuth 2.0 callback handler',
        description:
          'Target endpoint for Epson Connect redirect (`?code=...`). Exchanges authorization code for a Device Token (1h) and Refresh Token (30d).',
        parameters: [
          { name: 'code', in: 'query', schema: { type: 'string' } },
          { name: 'state', in: 'query', schema: { type: 'string' } },
          { name: 'error', in: 'query', schema: { type: 'string' } },
          { name: 'error_description', in: 'query', schema: { type: 'string' } }
        ],
        responses: {
          200: jsonResponse('Authorization code exchanged and tokens saved', { type: 'object' }),
          400: errorRef('Missing authorization code or Epson returned error (e.g. not_registered)')
        }
      }
    },
    '/api/auth/token': {
      post: {
        tags: ['Auth'],
        summary: 'Exchange, refresh, acquire application token, or inject manual token',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['mode'],
                properties: {
                  mode: {
                    type: 'string',
                    enum: ['authorization_code', 'refresh_token', 'client_credentials', 'manual']
                  },
                  code: { type: 'string' },
                  redirectUri: { type: 'string', format: 'uri' },
                  refreshToken: { type: 'string' },
                  deviceToken: { type: 'string' },
                  applicationToken: { type: 'string' },
                  expiresInSeconds: { type: 'integer', minimum: 60, maximum: 86400 }
                }
              },
              examples: {
                exchangeCode: {
                  summary: 'Exchange authorization_code',
                  value: {
                    mode: 'authorization_code',
                    code: 'auth-code-from-callback'
                  }
                },
                refreshDeviceToken: {
                  summary: 'Refresh device token',
                  value: {
                    mode: 'refresh_token'
                  }
                },
                fetchAppToken: {
                  summary: 'Acquire client_credentials application token',
                  value: {
                    mode: 'client_credentials'
                  }
                },
                manualToken: {
                  summary: 'Inject pre-acquired device token for testing',
                  value: {
                    mode: 'manual',
                    deviceToken: 'your-device-token',
                    expiresInSeconds: 3600
                  }
                }
              }
            }
          }
        },
        responses: {
          200: jsonResponse('Token operation succeeded', { type: 'object' }),
          400: errorRef('Validation error'),
          401: errorRef('Missing or invalid credentials / refresh token')
        }
      }
    },
    '/api/auth/status': {
      get: {
        tags: ['Auth'],
        summary: 'Check masked token & authentication status',
        responses: {
          200: jsonResponse('Masked authentication state retrieved', { type: 'object' })
        }
      }
    },
    '/api/auth/revoke': {
      post: {
        tags: ['Auth'],
        summary: 'Revoke Epson Connect tokens and clear local session',
        requestBody: {
          required: false,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  token: { type: 'string' },
                  tokenTypeHint: { type: 'string', enum: ['access_token', 'refresh_token'] },
                  target: { type: 'string', enum: ['device', 'application', 'all'], default: 'all' }
                }
              },
              example: { target: 'all' }
            }
          }
        },
        responses: {
          200: jsonResponse('Tokens revoked successfully', { type: 'object' })
        }
      }
    },
    '/api/printing/device': {
      get: {
        tags: ['Printing - Device & Capabilities'],
        summary: 'Get printer device information',
        responses: {
          200: jsonResponse('Device info retrieved', {
            type: 'object',
            properties: {
              productName: { type: 'string', example: 'EPSON ET-2850 Series' },
              serialNumber: { type: 'string', example: 'ABCDE12345' },
              multiByteDisplay: { type: 'boolean', example: false },
              connected: { type: 'boolean', example: true }
            }
          }),
          401: errorRef('Device not authenticated'),
          404: errorRef('Device not found')
        }
      }
    },
    '/api/printing/capabilities': {
      get: {
        tags: ['Printing - Device & Capabilities'],
        summary: 'Get printing capabilities or device default print settings',
        parameters: [
          {
            name: 'mode',
            in: 'query',
            schema: { type: 'string', enum: CAPABILITY_MODES, default: 'document' },
            description: 'Use "document" or "photo" for supported media matrix, or "default" for printer defaults.'
          }
        ],
        responses: {
          200: jsonResponse('Capabilities or default settings retrieved', { type: 'object' }),
          401: errorRef('Device not authenticated'),
          404: errorRef('Device not found')
        }
      }
    },
    '/api/printing/print': {
      post: {
        tags: ['Printing - Jobs'],
        summary: 'One-shot file print (Create Job + Upload Binary + Execute Print)',
        description:
          'Uploads a document or image directly via `multipart/form-data` and executes all 3 Epson Connect V2 steps automatically.\n\n' +
          `Allowed extensions (Appendix G): \`${ALLOWED_PRINTABLE_EXTENSIONS.join(', ')}\` (max 20 MB).`,
        requestBody: {
          required: true,
          content: {
            'multipart/form-data': {
              schema: {
                type: 'object',
                required: ['file'],
                properties: {
                  file: { type: 'string', format: 'binary' },
                  jobName: { type: 'string', maxLength: 256, example: 'sample-print.pdf' },
                  printMode: { type: 'string', enum: PRINT_MODES, default: 'document' },
                  printSettings: {
                    type: 'string',
                    description:
                      'Optional JSON string matching PrintSettings schema. If omitted, Epson uses device defaults.',
                    example:
                      '{"paperSize":"ps_a4","paperType":"pt_plainpaper","borderless":false,"printQuality":"normal","paperSource":"auto","colorMode":"color","copies":1}'
                  }
                }
              }
            }
          }
        },
        responses: {
          202: jsonResponse('File uploaded and submitted to Epson Connect', {
            type: 'object',
            properties: {
              jobId: { type: 'string' },
              jobName: { type: 'string' },
              printMode: { type: 'string', enum: PRINT_MODES },
              originalName: { type: 'string' },
              epsonFileName: { type: 'string', example: '1.pdf' },
              contentType: { type: 'string', example: 'application/pdf' },
              sizeBytes: { type: 'integer' },
              status: { type: 'string', example: 'submitted' }
            }
          }),
          400: errorRef('Invalid print settings or missing file'),
          401: errorRef('Device not authenticated'),
          413: errorRef('File exceeds 20 MB limit'),
          415: errorRef('Unsupported file extension')
        }
      }
    },
    '/api/printing/jobs': {
      post: {
        tags: ['Printing - Jobs'],
        summary: 'Create a new print job or duplicate an existing print job',
        description:
          'Send `{ jobName, printMode, printSettings? }` to create a new job (`uploadUri` is returned and cached for step 2), ' +
          'or send `{ fromJobId, jobName?, printSettings? }` to duplicate an existing job.',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                oneOf: [
                  { $ref: '#/components/schemas/CreatePrintJobRequest' },
                  { $ref: '#/components/schemas/DuplicatePrintJobRequest' }
                ]
              },
              examples: {
                createNewJob: {
                  summary: 'Create new print job',
                  value: {
                    jobName: 'sample.pdf',
                    printMode: 'document',
                    printSettings: {
                      paperSize: 'ps_a4',
                      paperType: 'pt_plainpaper',
                      borderless: false,
                      printQuality: 'normal',
                      paperSource: 'auto',
                      colorMode: 'mono',
                      doubleSided: 'none',
                      reverseOrder: false,
                      copies: 1,
                      collate: true
                    }
                  }
                },
                createWithDeviceDefaults: {
                  summary: 'Create job using printer default settings',
                  value: {
                    jobName: 'quick-doc.pdf',
                    printMode: 'document'
                  }
                },
                duplicateExistingJob: {
                  summary: 'Duplicate existing job',
                  value: {
                    fromJobId: '886ba15084e744c98d9913786bbaf1ac',
                    jobName: 'reprint-color',
                    printSettings: {
                      colorMode: 'color',
                      copies: 2
                    }
                  }
                }
              }
            }
          }
        },
        responses: {
          201: jsonResponse('Print job created or duplicated', { type: 'object' }),
          400: errorRef('Invalid print settings or payload'),
          401: errorRef('Device not authenticated'),
          404: errorRef('Device or source job not found')
        }
      }
    },
    '/api/printing/jobs/{jobId}': {
      get: {
        tags: ['Printing - Jobs'],
        summary: 'Get print job status and metadata',
        parameters: [
          {
            name: 'jobId',
            in: 'path',
            required: true,
            schema: { type: 'string' },
            example: '886ba15084e744c98d9913786bbaf1ac'
          }
        ],
        responses: {
          200: jsonResponse('Print job details retrieved', {
            type: 'object',
            properties: {
              status: { type: 'string', enum: PRINT_JOB_STATUSES },
              jobName: { type: 'string' },
              totalPages: { type: 'integer' },
              startDate: { type: 'string' },
              updateDate: { type: 'string' }
            }
          }),
          404: errorRef('Device or print job not found')
        }
      }
    },
    '/api/printing/jobs/{jobId}/upload': {
      post: {
        tags: ['Printing - Jobs'],
        summary: 'Upload file binary to Epson uploadUri for a created print job',
        parameters: [
          {
            name: 'jobId',
            in: 'path',
            required: true,
            schema: { type: 'string' }
          }
        ],
        requestBody: {
          required: true,
          content: {
            'multipart/form-data': {
              schema: {
                type: 'object',
                required: ['file'],
                properties: {
                  file: { type: 'string', format: 'binary' },
                  uploadUri: {
                    type: 'string',
                    format: 'uri',
                    description:
                      'Optional if jobId was created via this server (auto-resolved from cache).'
                  }
                }
              }
            }
          }
        },
        responses: {
          200: jsonResponse('File uploaded to Epson upload server', { type: 'object' }),
          400: errorRef('Missing file or uploadUri'),
          409: errorRef('A file with the same name was already uploaded'),
          413: errorRef('File exceeds 20 MB limit'),
          415: errorRef('Unsupported file type')
        }
      }
    },
    '/api/printing/jobs/{jobId}/action': {
      post: {
        tags: ['Printing - Jobs'],
        summary: 'Execute or cancel a print job',
        parameters: [
          {
            name: 'jobId',
            in: 'path',
            required: true,
            schema: { type: 'string' }
          }
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['action'],
                properties: {
                  action: { type: 'string', enum: PRINT_JOB_ACTIONS }
                }
              },
              examples: {
                startPrinting: { summary: 'Execute print', value: { action: 'print' } },
                cancelPrinting: { summary: 'Cancel queued job', value: { action: 'cancel' } }
              }
            }
          }
        },
        responses: {
          200: jsonResponse('Print job canceled', { type: 'object' }),
          202: jsonResponse('Print job execution accepted by Epson Connect', { type: 'object' }),
          400: errorRef('Invalid print data'),
          403: errorRef('Job limit exceeded or cancel not allowed after printing started'),
          404: errorRef('Device or print job not found')
        }
      }
    },
    '/api/printing/notifications': {
      get: {
        tags: ['Printing - Notifications'],
        summary: 'Get Epson notification callback settings (and optional received events)',
        parameters: [
          {
            name: 'includeEvents',
            in: 'query',
            schema: { type: 'string', enum: ['false', 'true'], default: 'false' },
            description: 'Include recent webhook callbacks received at /api/printing/notifications/webhook'
          }
        ],
        responses: {
          200: jsonResponse('Notification settings retrieved', { type: 'object' })
        }
      },
      put: {
        tags: ['Printing - Notifications'],
        summary: 'Update Epson print job notification settings',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['notification'],
                properties: {
                  notification: { type: 'boolean' },
                  callbackUri: {
                    type: 'string',
                    format: 'uri',
                    minLength: 11,
                    maxLength: 2048
                  }
                }
              },
              example: {
                notification: true,
                callbackUri: 'https://your-public-host.example.com/api/printing/notifications/webhook'
              }
            }
          }
        },
        responses: {
          200: jsonResponse('Notification settings updated', { type: 'object' }),
          400: errorRef('Invalid notification payload')
        }
      }
    },
    '/api/printing/notifications/webhook': {
      post: {
        tags: ['Printing - Notifications'],
        summary: 'Receive Epson Connect print status webhook callback',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['Param'],
                properties: {
                  Param: {
                    type: 'object',
                    required: ['Type', 'JobId', 'JobStatus', 'UpdateDate'],
                    properties: {
                      Type: { type: 'string', enum: CALLBACK_PRINT_TYPES },
                      JobId: { type: 'string' },
                      JobStatus: { type: 'string', enum: CALLBACK_JOB_STATUSES },
                      UpdateDate: { type: 'string', example: '2026/12/17 12:00:00' }
                    }
                  }
                }
              }
            }
          }
        },
        responses: {
          200: jsonResponse('Webhook recorded', { type: 'object' }),
          400: errorRef('Invalid webhook payload')
        }
      }
    }
  }
};
