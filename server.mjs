import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { listChains, routeFor, makeReceipt } from './routes.mjs';

const server = new McpServer({name:'konbini-print',version:'0.1.0'});
function result(data, qr) {
  return {
    structuredContent:data,
    content:[{type:'text',text:JSON.stringify(data,null,2)},...(qr?[{type:'image',...qr}]:[])],
  };
}
function safe(fn) {
  return async input => {
    try { return fn(input); }
    catch(e) { return {isError:true,content:[{type:'text',text:e.message}]}; }
  };
}
const annotations={readOnlyHint:true, openWorldHint:false, idempotentHint:true};
server.registerTool('list_convenience_stores',{
  description:'List supported Japanese convenience stores and their official document print providers.',
  inputSchema:{},annotations,
},safe(()=>result({chains:listChains()})));
server.registerTool('plan_print_registration',{
  description:'Map a selected store to the official browser workflow. This tool never uploads or registers a file.',
  inputSchema:{chain:z.string().trim().min(1).max(100)},annotations,
},safe(({chain})=>result({route:routeFor(chain),next:'client_browser',uploaded:false})));
server.registerTool('format_print_receipt',{
  description:'Package a previously observed vendor print number, displayed expiry and official QR image. This does not register or verify against the network. Never encode the number into a replacement QR.',
  inputSchema:{
    chain:z.string().trim().min(1).max(100),
    code:z.string().trim().min(1).max(40),
    expiresAtJst:z.string().trim().min(1).max(100).nullable(),
    readiness:z.enum(['ready','processing','unconfirmed']),
    qr:z.object({mimeType:z.enum(['image/png','image/jpeg']),data:z.string().min(1).max(2796204)}).optional(),
    qrUnavailableReason:z.string().trim().min(1).max(300).optional(),
  },annotations,
},safe(input=>result(makeReceipt(input),input.qr)));
await server.connect(new StdioServerTransport());
