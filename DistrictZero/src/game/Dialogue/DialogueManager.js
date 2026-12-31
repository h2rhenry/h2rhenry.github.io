import dialoguesConfig from '../../data/dialoguesConfig.json';

/**
 * Phase 6.4 Dialogue Manager handling branching multi-node NPC conversations.
 */
export class DialogueManager {
  constructor(eventBus, dialogueUI) {
    this._eventBus = eventBus;
    this._ui = dialogueUI;
    this._data = dialoguesConfig.dialogues || {};
    this.activeNpcId = null;
    this.activeDialogue = null;
    this.currentNode = null;
  }

  startForNpc(npcId, fallbackName = 'NPC', fallbackText = 'Chào bạn!') {
    const entry = this._data[npcId];
    this.activeNpcId = npcId;
    if (entry && Array.isArray(entry.nodes) && entry.nodes.length > 0) {
      this.activeDialogue = entry;
      this.currentNode = entry.nodes[0];
    } else {
      this.activeDialogue = {
        speaker: fallbackName,
        nodes: [{ id: 'start', text: fallbackText, choices: [{ label: 'Đóng', next: null }] }]
      };
      this.currentNode = this.activeDialogue.nodes[0];
    }

    this._ui.open({
      speaker: this.activeDialogue.speaker,
      text: this.currentNode.text,
      choices: this.currentNode.choices || [{ label: 'Đóng', next: null }],
      onChoose: (nextId) => this._advance(nextId),
      onClose: () => this.close()
    });
  }

  _advance(nextId) {
    if (!nextId || !this.activeDialogue) {
      this.close();
      return;
    }
    const next = this.activeDialogue.nodes.find((n) => n.id === nextId);
    if (!next) {
      this.close();
      return;
    }
    this.currentNode = next;
    this._ui.showNode({
      speaker: this.activeDialogue.speaker,
      text: next.text,
      choices: next.choices || [{ label: 'Đóng', next: null }],
      onChoose: (id) => this._advance(id),
      onClose: () => this.close()
    });
  }

  close() {
    this.activeNpcId = null;
    this.activeDialogue = null;
    this.currentNode = null;
    this._ui.close();
  }
}
