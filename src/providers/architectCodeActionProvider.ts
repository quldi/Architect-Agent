import * as vscode from 'vscode';

export class ArchitectCodeActionProvider implements vscode.CodeActionProvider {
    public static readonly providedCodeActionKinds = [
        vscode.CodeActionKind.QuickFix
    ];

    provideCodeActions(
        document: vscode.TextDocument,
        range: vscode.Range | vscode.Selection,
        context: vscode.CodeActionContext,
        token: vscode.CancellationToken
    ): vscode.CodeAction[] {
        const actions: vscode.CodeAction[] = [];

        for (const diagnostic of context.diagnostics) {
            if (diagnostic.code === 'ARCHITECT_TOO_COMPLEX') {
                const action = new vscode.CodeAction(
                    '💡 Extract business logic to custom hook (Architect Agent)',
                    vscode.CodeActionKind.QuickFix
                );
                
                action.command = {
                    command: 'architect-agent.extractHook',
                    title: 'Extract hook using LLM',
                    arguments: [document, diagnostic.range]
                };
                
                action.diagnostics = [diagnostic];
                action.isPreferred = true; 
                actions.push(action);
            }
        }

        return actions;
    }
}