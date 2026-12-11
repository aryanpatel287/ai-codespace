import axios from 'axios';
import * as z from 'zod';
import { tool } from 'langchain';

export const listFiles = tool(
    async ({}, config) => {
        const writer = config.writer;
        writer('listFiles tool invoked');

        const response = await axios.get(
            `http://sandbox-service-${config?.context?.projectId}:3000/api/list-files`,
        );

        return JSON.stringify(response.data);
    },
    {
        name: 'list_files',
        description: 'Lists all files, directories and subdirectories in the working directory.',
        schema: z.object({}),
    },
);

export const readFiles = tool(
    async ({ files }, config) => {
        const writer = config.writer;
        writer(`readFiles tool invoked with files: ${files.join(', ')}`);

        const response = await axios.get(
            `http://sandbox-service-${config?.context?.projectId}:3000/api/read-files?files=${files.join(',')}`,
        );

        return JSON.stringify(response.data);
    },
    {
        name: 'read_files',
        description: 'Reads the content of specified files in the working directory.',
        schema: z.object({
            files: z.array(z.string()).describe('List of file paths to read'),
        }),
    },
);

export const updateFiles = tool(
    async ({ updates }, config) => {
        const writer = config.writer;
        const fileNames = updates.map((f) => f.file).join(', ');
        writer(`updateFiles tool invoked with updates: ${fileNames}`);

        const response = await axios.patch(
            `http://sandbox-service-${config?.context?.projectId}:3000/api/update-files`,
            { files },
        );

        return JSON.stringify(response.data);
    },
    {
        name: 'update_files',
        description: 'Updates the content of specified files in the working directory.',
        schema: z.object({
            updates: z.array(
                z.object({
                    file: z.string().describe('File path to update'),
                    content: z.string().describe('New content for the file'),
                }),
            ),
        }),
    },
);

export const createFiles = tool(
    async ({ files }, config) => {
        const writer = config.writer;
        const fileNames = files.map((f) => f.file).join(', ');

        writer(`createFiles tool invoked with files: ${fileNames}`);

        const response = await axios.post(
            `http://sandbox-service-${config?.context?.projectId}:3000/api/create-files`,
            { files },
        );

        return JSON.stringify(response.data);
    },
    {
        name: 'create_files',
        description: 'Creates new files in the working directory.',
        schema: z.object({
            files: z.array(
                z.object({
                    file: z.string().describe('File path to create'),
                    content: z.string().describe('Content for the new file'),
                }),
            ),
        }),
    },
);
