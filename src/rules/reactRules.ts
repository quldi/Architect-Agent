import * as vscode from 'vscode';

export function validateReactComplexity(document: vscode.TextDocument): vscode.Diagnostic[] {
    const diagnostics: vscode.Diagnostic[] = [];
    const text = document.getText();
    const filePath = document.fileName;

    if (!filePath.endsWith('.tsx') && !filePath.endsWith('.jsx')) {
        return diagnostics;
    }

    const lineCount = document.lineCount;
    const useStateMatches = text.match(/useState\s*\(?/g) || [];
    const useEffectMatches = text.match(/useEffect\s*\(?/g) || [];
    const totalHooks = useStateMatches.length + useEffectMatches.length;

    const MAX_LINES = 150; 
    const MAX_HOOKS = 5;

    if (lineCount > MAX_LINES || totalHooks > MAX_HOOKS) {
        const range = new vscode.Range(0, 0, 0, document.lineAt(0).text.length);
        
        let reason = '';
        if (lineCount > MAX_LINES) {
            reason += `File size is too large (${lineCount}/${MAX_LINES} lines). `;
        }
        if (totalHooks > MAX_HOOKS) {
            reason += `Too many states/effects detected (${totalHooks}/${MAX_HOOKS} hooks). `;
        }

        const diagnostic = new vscode.Diagnostic(
            range,
            `Architect Warning: Component violates Clean Architecture. ${reason}Business logic is tangled. Separate this logic into a dedicated Custom Hook.`,
            vscode.DiagnosticSeverity.Warning
        );
        
        diagnostic.code = 'ARCHITECT_TOO_COMPLEX';
        diagnostics.push(diagnostic);
    }

    return diagnostics;
}