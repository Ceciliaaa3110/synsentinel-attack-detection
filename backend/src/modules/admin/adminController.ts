import { Request, Response } from "express";
import type { MonitoringService } from "../detection/MonitoringService";
import type { UserService } from "../auth/UserService";

/**
 * Controller delle funzioni amministrative.
 * Il modulo admin non ha logica propria: espone, dietro autorizzazione,
 * i servizi pubblici dei moduli detection (MonitoringService) e auth (UserService).
 */
export class AdminController {
  constructor(
    private readonly monitoringService: MonitoringService,
    private readonly userService: UserService
  ) {}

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

  getBlockedIps = async (req: Request, res: Response) => {
    res.json(await this.monitoringService.listBlockedIps());
  };

  createUser = async (req: Request, res: Response) => {
    const { username, password } = req.body ?? {};
    res.status(201).json(await this.userService.createUser(username, password));
  };

  listUsers = async (req: Request, res: Response) => {
    res.json(await this.userService.listUsers());
  };
}
