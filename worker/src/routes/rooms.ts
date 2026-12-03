import type { Router } from "../lib/router";
import { json, requireMuseum } from "../lib/http";
import { listRooms } from "../repositories/roomRepo";
import { toRoom } from "../services/mappers";

export function registerRoomRoutes(router: Router): void {
  router.get("/api/rooms", async (ctx) => {
    const { museumId } = requireMuseum(ctx);
    const rows = await listRooms(ctx.env, museumId);
    return json({ items: rows.map(toRoom) });
  });
}