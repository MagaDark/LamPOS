declare global {
  namespace Express {
    interface Request {
      user?: { id: string; role: string };
      requestId?: string;
      pinApprovedBy?: { id: string; role: string };
    }
  }
}

export {};
