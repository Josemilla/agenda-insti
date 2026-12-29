import { Plugin, WorkspaceLeaf } from "obsidian";
import { VIEW_TYPE_INSTI } from "./constants";
import { InstiView } from "./views/InstiView";

export default class AgendaInstiPlugin extends Plugin {
	async onload(): Promise<void> {
		this.registerView(VIEW_TYPE_INSTI, (leaf) => new InstiView(leaf));

		this.addRibbonIcon("graduation-cap", "Abrir Agenda Instituto", () => {
			void this.activateView();
		});

		this.addCommand({
			id: "open-agenda-insti",
			name: "Abrir Agenda Instituto",
			icon: "graduation-cap",
			callback: () => {
				void this.activateView();
			},
		});

		this.registerObsidianProtocolHandler("agenda-insti", () => {
			void this.activateView();
		});
	}

	async activateView(): Promise<void> {
		const { workspace } = this.app;
		let leaf: WorkspaceLeaf | null = null;
		const leaves = workspace.getLeavesOfType(VIEW_TYPE_INSTI);

		if (leaves.length > 0) {
			leaf = leaves[0];
		} else {
			leaf = workspace.getLeaf("tab");
			if (leaf) {
				await leaf.setViewState({ type: VIEW_TYPE_INSTI, active: true });
			}
		}

		if (leaf) {
			await workspace.revealLeaf(leaf);
		}
	}
}
