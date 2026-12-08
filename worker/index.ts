import handler from "vinext/server/fetch-handler";
import {env as runtimeEnv} from 'cloudflare:workers';
import { runWithConnectorBinding } from "../lib/connector-context";
import type { ConnectorBinding } from "../lib/connector-contract.mjs";
import { sessionGate } from '../lib/idle-session';
import { advanceAgencyAi } from '../lib/agency-ai';

const worker = {
  scheduled(controller: ScheduledController, env: Cloudflare.Env, ctx: ExecutionContext) {
    if (!env.DB) return;
    ctx.waitUntil(advanceAgencyAi(env.DB, controller.scheduledTime).catch(error => {
      console.error('Scheduled agency AI tick failed', error);
    }));
  },
  fetch(request: Request, env: Cloudflare.Env, ctx: ExecutionContext<{ CONNECTORS?: ConnectorBinding }>) {
    const selfHosted=process.env.IRONCLAD_SELF_HOSTED === '1';
    const gameEnv=selfHosted ? {...env,DB:runtimeEnv.DB} : env;
    let gameRequest=request;
    if(selfHosted){
      const origin=process.env.IRONCLAD_PUBLIC_ORIGIN;
      if(!origin)return Response.json({error:'Public origin is not configured.'},{status:503});
      const incoming=new URL(request.url);
      gameRequest=new Request(new URL(incoming.pathname+incoming.search,origin),request);
    }
    let binding = ctx?.props?.CONNECTORS;
    // Local preview emulates the same request-scoped capability. This branch and
    // the auxiliary service binding are absent from production builds.
    if (import.meta.env.DEV && !binding && gameEnv.CONNECTORS) {
      const preview = gameEnv.CONNECTORS;
      const expiresAt = Date.now() + 60_000;
      binding = {
        async getContext() {
          if (Date.now() >= expiresAt) return { status: "request_context_expired" };
          return preview.getContext?.() ?? { status: "binding_unavailable" };
        },
        async invoke(connectorId, actionName, args) {
          if (Date.now() >= expiresAt) {
            return { status: "request_context_expired", message: "This request has expired. Please try again." };
          }
          return preview.invoke(connectorId, actionName, args);
        },
      };
    }
    return runWithConnectorBinding(binding, async () => {
      try { return await sessionGate(gameRequest, gameEnv.DB, (authenticatedRequest?: Request) => handler.fetch(authenticatedRequest ?? gameRequest, gameEnv, ctx), Date.now(), (gameEnv as Cloudflare.Env & {IRONCLAD_LOCAL_DEMO?:string}).IRONCLAD_LOCAL_DEMO === '1'); }
      catch { return Response.json({error:'Session service unavailable.'},{status:503,headers:{'Cache-Control':'no-store'}}); }
    });
  },
};

export default worker;
