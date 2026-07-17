import * as vscode from 'vscode';
import * as path from 'path';
import { validateNextjsStructure } from './rules/nextjsRules';
import { validateReactComplexity } from './rules/reactRules';
import { ArchitectCodeActionProvider } from './providers/architectCodeActionProvider';
import { requestCodeRefactor } from './agent/brain';

export function activate(context: vscode.ExtensionContext) {
    const diagnosticCollection = vscode.languages.createDiagnosticCollection('architect-agent');
    context.subscriptions.push(diagnosticCollection);

    const runValidation = (document: vscode.TextDocument) => {
        const nextjsDiagnostics = validateNextjsStructure(document);
        const reactDiagnostics = validateReactComplexity(document);
        diagnosticCollection.set(document.uri, [...nextjsDiagnostics, ...reactDiagnostics]);
    };

    context.subscriptions.push(
        vscode.workspace.onDidOpenTextDocument(runValidation),
        vscode.workspace.onDidSaveTextDocument(runValidation),
        vscode.workspace.onDidCloseTextDocument((doc) => diagnosticCollection.delete(doc.uri))
    );

    const selector = [
        { scheme: 'file', language: 'javascriptreact' },
        { scheme: 'file', language: 'typescriptreact' }
    ];
    context.subscriptions.push(
        vscode.languages.registerCodeActionsProvider(selector, new ArchitectCodeActionProvider(), {
            providedCodeActionKinds: ArchitectCodeActionProvider.providedCodeActionKinds
        })
    );

    context.subscriptions.push(
        vscode.commands.registerCommand('architect-agent.extractHook', async (document: vscode.TextDocument, range: vscode.Range) => {
            const parsedPath = path.parse(document.fileName);
            const fileName = parsedPath.name;
            
            const folderSegments = parsedPath.dir.replace(/\\/g, '/').split('/');
            const currentFolderName = folderSegments[folderSegments.length - 1] || 'root';

            const config = vscode.workspace.getConfiguration('architect-agent');
            let apiKey = config.get<string>('geminiApiKey')?.trim();

            if (!apiKey) {
                const inputtedKey = await vscode.window.showInputBox({
                    prompt: "Enter your Gemini API Key from Google AI Studio to run the extension",
                    placeHolder: "AIzaSy...",
                    ignoreFocusOut: true,
                    password: true 
                });

                if (!inputtedKey) {
                    vscode.window.showWarningMessage("Aborted: Gemini API Key is required.");
                    return;
                }

                await config.update('geminiApiKey', inputtedKey, vscode.ConfigurationTarget.Global);
                apiKey = inputtedKey;
            }
            
            await vscode.window.withProgress({
                location: vscode.ProgressLocation.Notification,
                title: "Architect Agent",
                cancellable: false
            }, async (progress) => {
                progress.report({ message: "Dissecting code and mapping architecture layout..." });

                try {
                    const fullCode = document.getText();
                    const result = await requestCodeRefactor(fileName, fullCode, currentFolderName, apiKey!);

                    if (!result.shouldRefactor || result.modules.length === 0) {
                        vscode.window.showInformationMessage("Architect Agent: Component structure is already clean.");
                        return;
                    }

                    progress.report({ message: "Writing optimized modules to workspace..." });

                    const wsEdit = new vscode.WorkspaceEdit();
                    const currentFolder = parsedPath.dir;

                    for (const module of result.modules) {
                        const newModulePath = path.join(currentFolder, module.fileName);
                        const newModuleUri = vscode.Uri.file(newModulePath);
                        
                        wsEdit.createFile(newModuleUri, { overwrite: true });
                        wsEdit.insert(newModuleUri, new vscode.Position(0, 0), module.content);
                    }

                    const allDocumentRange = new vscode.Range(
                        document.positionAt(0),
                        document.positionAt(fullCode.length)
                    );
                    wsEdit.replace(document.uri, allDocumentRange, result.updatedComponentContent);

                    await vscode.workspace.applyEdit(wsEdit);
                    await vscode.commands.executeCommand('editor.action.formatDocument');

                    runValidation(document);

                    vscode.window.showInformationMessage(`Success! Code successfully decoupled into ${result.modules.length} modular file(s).`);

                } catch (err: any) {
                    vscode.window.showErrorMessage(`Architect Agent Failed: ${err.message}`);
                }
            });
        })
    );
}

export function deactivate() {}