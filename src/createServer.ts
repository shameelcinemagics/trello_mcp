import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  InitializeRequestSchema,
  ListResourcesRequestSchema,
  ListPromptsRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';

import {
  listBoardsTool,
  getBoardDetailsTool,
  getListsTool,
  createBoardTool,
  handleListBoards,
  handleGetBoardDetails,
  handleGetLists,
  handleCreateBoard,
} from './tools/boards.js';

import {
  createCardTool,
  updateCardTool,
  moveCardTool,
  getCardTool,
  handleCreateCard,
  handleUpdateCard,
  handleMoveCard,
  handleGetCard,
} from './tools/cards.js';

import { trelloSearchTool, handleTrelloSearch } from './tools/search.js';

import {
  trelloGetListCardsTool,
  handleTrelloGetListCards,
  trelloCreateListTool,
  handleTrelloCreateList,
  trelloAddCommentTool,
  handleTrelloAddComment,
} from './tools/lists.js';

import {
  trelloGetUserBoardsTool,
  handleTrelloGetUserBoards,
  trelloGetMemberTool,
  handleTrelloGetMember,
} from './tools/members.js';

import {
  trelloGetBoardCardsTool,
  handleTrelloGetBoardCards,
  trelloGetCardActionsTool,
  handleTrelloGetCardActions,
  trelloGetCardAttachmentsTool,
  handleTrelloGetCardAttachments,
  trelloGetCardChecklistsTool,
  handleTrelloGetCardChecklists,
  trelloGetBoardMembersTool,
  handleTrelloGetBoardMembers,
  trelloGetBoardLabelsTool,
  handleTrelloGetBoardLabels,
} from './tools/advanced.js';

/**
 * Build a fully configured Trello MCP Server instance.
 *
 * Credentials are captured in a closure and injected into every tool call,
 * matching the behavior of the stdio entry point. Each transport (stdio or
 * a single HTTP session) should get its own Server instance via this factory.
 */
export function createTrelloServer(apiKey: string, token: string): Server {
  const server = new Server(
    {
      name: 'trello-mcp',
      version: '1.0.0',
    },
    {
      capabilities: {
        tools: {},
        resources: {},
        prompts: {},
      },
    }
  );

  server.setRequestHandler(InitializeRequestSchema, async () => {
    return {
      protocolVersion: '2024-11-05',
      capabilities: {
        tools: {},
        resources: {},
        prompts: {},
      },
      serverInfo: {
        name: 'trello-mcp',
        version: '1.0.0',
      },
    };
  });

  server.setRequestHandler(ListToolsRequestSchema, async () => {
    return {
      tools: [
        // Phase 1: Essential tools
        trelloSearchTool,
        trelloGetUserBoardsTool,
        getBoardDetailsTool,
        createBoardTool,
        getCardTool,
        createCardTool,
        // Phase 2: Core operations
        updateCardTool,
        moveCardTool,
        trelloAddCommentTool,
        trelloGetListCardsTool,
        trelloCreateListTool,
        // Original tools (maintained for compatibility)
        listBoardsTool,
        getListsTool,
        // Member management
        trelloGetMemberTool,
        // Phase 3: Advanced features
        trelloGetBoardCardsTool,
        trelloGetCardActionsTool,
        trelloGetCardAttachmentsTool,
        trelloGetCardChecklistsTool,
        trelloGetBoardMembersTool,
        trelloGetBoardLabelsTool,
      ],
    };
  });

  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const { name, arguments: args } = request.params;

    // Inject credentials into arguments
    const argsWithCredentials = {
      ...args,
      apiKey,
      token,
    };

    switch (name) {
      // Phase 1: Essential tools
      case 'trello_search':
        return await handleTrelloSearch(argsWithCredentials);
      case 'trello_get_user_boards':
        return await handleTrelloGetUserBoards(argsWithCredentials);
      case 'get_board_details':
        return await handleGetBoardDetails(argsWithCredentials);
      case 'create_board':
        return await handleCreateBoard(argsWithCredentials);
      case 'get_card':
        return await handleGetCard(argsWithCredentials);
      case 'create_card':
        return await handleCreateCard(argsWithCredentials);

      // Phase 2: Core operations
      case 'update_card':
        return await handleUpdateCard(argsWithCredentials);
      case 'move_card':
        return await handleMoveCard(argsWithCredentials);
      case 'trello_add_comment':
        return await handleTrelloAddComment(argsWithCredentials);
      case 'trello_get_list_cards':
        return await handleTrelloGetListCards(argsWithCredentials);
      case 'trello_create_list':
        return await handleTrelloCreateList(argsWithCredentials);

      // Original tools (maintained for compatibility)
      case 'list_boards':
        return await handleListBoards(argsWithCredentials);
      case 'get_lists':
        return await handleGetLists(argsWithCredentials);

      // Member management
      case 'trello_get_member':
        return await handleTrelloGetMember(argsWithCredentials);

      // Phase 3: Advanced features
      case 'trello_get_board_cards':
        return await handleTrelloGetBoardCards(argsWithCredentials);
      case 'trello_get_card_actions':
        return await handleTrelloGetCardActions(argsWithCredentials);
      case 'trello_get_card_attachments':
        return await handleTrelloGetCardAttachments(argsWithCredentials);
      case 'trello_get_card_checklists':
        return await handleTrelloGetCardChecklists(argsWithCredentials);
      case 'trello_get_board_members':
        return await handleTrelloGetBoardMembers(argsWithCredentials);
      case 'trello_get_board_labels':
        return await handleTrelloGetBoardLabels(argsWithCredentials);

      default:
        throw new Error(`Unknown tool: ${name}`);
    }
  });

  server.setRequestHandler(ListResourcesRequestSchema, async () => {
    return { resources: [] };
  });

  server.setRequestHandler(ListPromptsRequestSchema, async () => {
    return { prompts: [] };
  });

  return server;
}
