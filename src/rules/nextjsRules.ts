import * as vscode from 'vscode';
import * as path from 'path';

const RESERVED_NEXTJS_FILENAMES = new Set([
    'page', 'layout', 'loading', 'error', 'not-found', 'route', 'template', 'global-error', 'default'
]);

export function validateNextjsStructure(document: vscode.TextDocument): vscode.Diagnostic[] {
    const diagnostics: vscode.Diagnostic[] = [];
    const filePath = document.fileName;

    const normalizedPath = filePath.replace(/\\/g, '/');
    
    if (!normalizedPath.includes('/app/')) {
        return diagnostics;
    }

    const parsedPath = path.parse(normalizedPath);
    
    if (!['.ts', '.tsx', '.js', '.jsx'].includes(parsedPath.ext)) {
        return diagnostics;
    }

    if (!RESERVED_NEXTJS_FILENAMES.has(parsedPath.name)) {
        const isComponentFile = /^[A-Z]/.test(parsedPath.name); 

        if (isComponentFile) {
            const range = new vscode.Range(0, 0, 0, document.lineAt(0).text.length);
            const diagnostic = new vscode.Diagnostic(
                range,
                `Architect Warning: UI Component '${parsedPath.base}' should not be placed directly inside the 'app/' directory. Move it to the '@/components/ui/' directory.`,
                vscode.DiagnosticSeverity.Warning
            );
            diagnostic.code = 'ARCHITECT_INVALID_LOCATION';
            diagnostics.push(diagnostic);
        }
    }

    return diagnostics;
}