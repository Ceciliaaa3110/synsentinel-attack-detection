import { Request, Response } from "express";
import type { MonitoringService } from "../detection/MonitoringService";

/**
 * Controller delle funzioni amministrative.
 * Il modulo admin non ha logica propria: espone, dietro autorizzazione, i servizi pubblici del modulo detection.
 */
export class AdminController {
  constructor(private readonly monitoringService: MonitoringService) {}

  clearCache = (req: Request, res: Response) => {
    this.monitoringService.clearIpStates();
    res.json({ message: "Cache svuotata" });
  };

  getStatistics = (req: Request, res: Response) => {
    res.json(this.monitoringService.getIpStatistics());
  };

  getTrafficAnalysis = async (req: Request, res: Response) => {
    res.json(await this.monitoringService.listAnalyses());
  };
}
