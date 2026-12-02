import BlockedIp from "./BlockedIp";

/**
 * Repository dello storico degli IP bloccati.
 */
export class BlockedIpRepository {
  async save(sourceIp: string, reason: string) {
    return BlockedIp.create({ sourceIp, reason });
  }

  async findAll() {
    return BlockedIp.findAll({ order: [["createdAt", "DESC"]] });
  }
}
