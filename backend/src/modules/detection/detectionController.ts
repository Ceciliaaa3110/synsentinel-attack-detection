import { Request, Response } from "express";
import type { DetectionService } from "./DetectionService";
import type { TrafficSample } from "./trafficTypes";

/**
 * Controller della detection: passa al servizio i dati validati e restituisce il risultato.
 */
export class DetectionController {
  constructor(private readonly detectionService: DetectionService) {}

  detect = async (req: Request, res: Response) => {
    const { sourceIp, packets, bytes, synPacketsCount } = req.body;
    const sample: TrafficSample = { sourceIp, packets, bytes, synPacketsCount };
    res.json(await this.detectionService.analyze(sample));
  };
}
