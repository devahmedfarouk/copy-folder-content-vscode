import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';

export function activate(context: vscode.ExtensionContext) {
    // Register the command
    let disposable = vscode.commands.registerCommand('copy-folder-content.copyContent', async (uri: vscode.Uri, uris: vscode.Uri[]) => {
        
        // Determine folders to process.
        // If multiple folders are selected, they are passed in 'uris'.
        // If a single folder is selected (or triggered via keybinding), use 'uri'.
        const foldersToProcess = uris && uris.length > 0 ? uris : [uri];

        if (!foldersToProcess || foldersToProcess.length === 0) {
            vscode.window.showErrorMessage("No folder selected.");
            return;
        }

        let fullContent = "";
        let fileCount = 0;

        // List of folders to ignore to speed up the process and avoid unwanted files
        const ignoreList = ['.git', 'node_modules', '.DS_Store', 'dist', 'out'];

        try {
            await vscode.window.withProgress({
                location: vscode.ProgressLocation.Notification,
                title: "Reading folders content...",
                cancellable: false
            }, async () => {
                
                for (const folderUri of foldersToProcess) {
                    // Verify that the path is indeed a directory
                    const stats = fs.statSync(folderUri.fsPath);
                    if (stats.isDirectory()) {
                        const content = await readDirectoryRecursive(folderUri.fsPath, ignoreList);
                        fullContent += content;
                        // Approximate file count based on separators
                        fileCount += (content.match(/--- START OF FILE/g) || []).length;
                    }
                }
            });

            if (fullContent) {
                await vscode.env.clipboard.writeText(fullContent);
                vscode.window.showInformationMessage(`Copied content of ${fileCount} files from ${foldersToProcess.length} folder(s) to clipboard!`);
            } else {
                vscode.window.showWarningMessage("No files found to copy.");
            }

        } catch (error: any) {
            vscode.window.showErrorMessage(`Error copying content: ${error.message}`);
        }
    });

    context.subscriptions.push(disposable);
}

// Helper function to read directory recursively
async function readDirectoryRecursive(dirPath: string, ignoreList: string[]): Promise<string> {
    let results = "";
    const list = fs.readdirSync(dirPath);

    for (const file of list) {
        // Skip files/folders in the ignore list
        if (ignoreList.includes(file)) {
            continue;
        }

        const filePath = path.join(dirPath, file);
        const stat = fs.statSync(filePath);

        if (stat && stat.isDirectory()) {
            // Recurse into subdirectory
            results += await readDirectoryRecursive(filePath, ignoreList);
        } else {
            // Read file content
            try {
                // Read as UTF-8 text
                const fileContent = fs.readFileSync(filePath, 'utf-8');
                
                // Format the output
                results += `\n\n--- START OF FILE: ${file} ---\n`;
                results += `Path: ${filePath}\n`;
                results += `--------------------------\n`;
                results += fileContent;
                results += `\n--- END OF FILE: ${file} ---\n`;
            } catch (err) {
                // Skip binary or unreadable files
                console.log(`Skipping file: ${file}`);
            }
        }
    }
    return results;
}

export function deactivate() {}