/**
 * Grants mission rewards: money, reputation, and inventory items.
 */
export class MissionReward {
  static grant(definition, player, progressionManager = null, inventoryManager = null) {
    const money = definition.rewardMoney || 0;
    const reputation = definition.rewardReputation || 0;
    const items = Array.isArray(definition.rewardItems) ? definition.rewardItems : [];

    if (money > 0 && player?.addMoney) {
      player.addMoney(money);
    }
    if (reputation > 0 && progressionManager?.addReputation) {
      progressionManager.addReputation(reputation);
    }
    if (inventoryManager?.addItem) {
      for (const itemId of items) {
        inventoryManager.addItem(itemId, 1, true);
      }
    }
    return { money, reputation, items };
  }
}
