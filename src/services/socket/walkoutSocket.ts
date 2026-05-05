import { io, Socket } from "socket.io-client";

class WalkoutSocket {
  private socket: Socket | null = null;

  connect(token: string) {
    if (this.socket?.connected) return;

    this.socket = io("https://hanouty-api-docs-ahsv.onrender.com/walkout", {
      transports: ["websocket"],
      auth: {
        token,
      },
    });

    this.socket.on("connect", () => {
      console.log("[WS] connected", this.socket?.id);
    });

    this.socket.on("disconnect", () => {
      console.log("[WS] disconnected");
    });
  }

  joinCaddie(idCaddie: string) {
    if (!this.socket) return;

    this.socket.emit("walkout.subscribe", { idCaddie });
  }

  onWeightUpdate(callback: (data: any) => void) {
    this.socket?.on("weight:update", callback);
  }

  onCvResult(callback: (data: any) => void) {
    this.socket?.on("cv:result", callback);
  }

  disconnect() {
    this.socket?.disconnect();
    this.socket = null;
  }
}

export const walkoutSocket = new WalkoutSocket();