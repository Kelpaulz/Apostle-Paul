import type {
  FolderColor,
  ServiceFolderNode,
  ServiceLeafItem,
  ServiceNode,
} from "@/types/presenter";

export interface FlattenedServiceLeaf {
  item: ServiceLeafItem;
  parentFolderId: string | null;
  parentFolderName: string | null;
  effectiveThemeOverrideId: string | null;
}

export interface FolderOption {
  id: string;
  name: string;
  depth: number;
  color: FolderColor;
}

export function isFolderNode(node: ServiceNode): node is ServiceFolderNode {
  return node.type === "folder";
}

export function flattenLeafItems(
  nodes: ServiceNode[],
  parentFolder: ServiceFolderNode | null = null,
  inheritedThemeId: string | null = null
): FlattenedServiceLeaf[] {
  const result: FlattenedServiceLeaf[] = [];
  for (const node of nodes) {
    if (isFolderNode(node)) {
      const folderTheme = node.themeOverrideId ?? inheritedThemeId;
      result.push(...flattenLeafItems(node.children, node, folderTheme));
    } else {
      result.push({
        item: node,
        parentFolderId: parentFolder?.id ?? null,
        parentFolderName: parentFolder?.name ?? null,
        effectiveThemeOverrideId: node.themeOverrideId ?? inheritedThemeId ?? null,
      });
    }
  }
  return result;
}

export function findNodeWithContext(
  nodes: ServiceNode[],
  nodeId: string,
  parentFolder: ServiceFolderNode | null = null,
  inheritedThemeId: string | null = null
): {
  node: ServiceNode;
  parentFolderId: string | null;
  effectiveThemeOverrideId: string | null;
} | null {
  for (const node of nodes) {
    if (node.id === nodeId) {
      return {
        node,
        parentFolderId: parentFolder?.id ?? null,
        effectiveThemeOverrideId:
          (isFolderNode(node) ? node.themeOverrideId : node.themeOverrideId) ??
          inheritedThemeId ??
          null,
      };
    }
    if (isFolderNode(node)) {
      const folderTheme = node.themeOverrideId ?? inheritedThemeId;
      const found = findNodeWithContext(node.children, nodeId, node, folderTheme);
      if (found) return found;
    }
  }
  return null;
}

export function listFolders(
  nodes: ServiceNode[],
  depth = 0
): FolderOption[] {
  const result: FolderOption[] = [];
  for (const node of nodes) {
    if (isFolderNode(node)) {
      result.push({
        id: node.id,
        name: node.name,
        depth,
        color: node.color,
      });
      result.push(...listFolders(node.children, depth + 1));
    }
  }
  return result;
}

export function countLeafItems(node: ServiceNode): number {
  if (!isFolderNode(node)) return 1;
  return node.children.reduce((sum, child) => sum + countLeafItems(child), 0);
}

export function insertNodeIntoFolder(
  nodes: ServiceNode[],
  targetFolderId: string | null,
  newNode: ServiceNode
): ServiceNode[] {
  if (!targetFolderId) {
    return [...nodes, newNode];
  }
  let inserted = false;
  const walk = (list: ServiceNode[]): ServiceNode[] =>
    list.map((node) => {
      if (isFolderNode(node)) {
        if (node.id === targetFolderId) {
          inserted = true;
          return {
            ...node,
            collapsed: false,
            children: [...node.children, newNode],
          };
        }
        return {
          ...node,
          children: walk(node.children),
        };
      }
      return node;
    });

  const updated = walk(nodes);
  return inserted ? updated : [...updated, newNode];
}

export function updateNodeById(
  nodes: ServiceNode[],
  nodeId: string,
  updater: (node: ServiceNode) => ServiceNode
): ServiceNode[] {
  return nodes.map((node) => {
    if (node.id === nodeId) {
      return updater(node);
    }
    if (isFolderNode(node)) {
      return {
        ...node,
        children: updateNodeById(node.children, nodeId, updater),
      };
    }
    return node;
  });
}

export function removeNodeById(
  nodes: ServiceNode[],
  nodeId: string
): ServiceNode[] {
  return nodes
    .filter((node) => node.id !== nodeId)
    .map((node) =>
      isFolderNode(node)
        ? { ...node, children: removeNodeById(node.children, nodeId) }
        : node
    );
}

export function extractNodeById(
  nodes: ServiceNode[],
  nodeId: string
): { extracted: ServiceNode | null; remaining: ServiceNode[] } {
  let extracted: ServiceNode | null = null;
  const walk = (list: ServiceNode[]): ServiceNode[] => {
    const out: ServiceNode[] = [];
    for (const node of list) {
      if (node.id === nodeId) {
        extracted = node;
        continue;
      }
      if (isFolderNode(node)) {
        out.push({
          ...node,
          children: walk(node.children),
        });
      } else {
        out.push(node);
      }
    }
    return out;
  };
  const remaining = walk(nodes);
  return { extracted, remaining };
}

export function isDescendantOrSelf(
  nodes: ServiceNode[],
  ancestorId: string,
  candidateId: string
): boolean {
  if (ancestorId === candidateId) return true;
  const found = findNodeWithContext(nodes, ancestorId);
  if (!found || !isFolderNode(found.node)) return false;

  const contains = (children: ServiceNode[]): boolean =>
    children.some(
      (child) =>
        child.id === candidateId ||
        (isFolderNode(child) && contains(child.children))
    );

  return contains(found.node.children);
}

export function moveNodeStep(
  nodes: ServiceNode[],
  nodeId: string,
  delta: -1 | 1
): ServiceNode[] {
  const index = nodes.findIndex((n) => n.id === nodeId);
  if (index !== -1) {
    const target = index + delta;
    if (target < 0 || target >= nodes.length) return nodes;
    const next = [...nodes];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    return next;
  }

  return nodes.map((node) =>
    isFolderNode(node)
      ? { ...node, children: moveNodeStep(node.children, nodeId, delta) }
      : node
  );
}

export function moveNodeRelative(
  nodes: ServiceNode[],
  draggedId: string,
  targetId: string,
  mode: "inside" | "before"
): ServiceNode[] {
  if (draggedId === targetId) return nodes;
  if (isDescendantOrSelf(nodes, draggedId, targetId)) return nodes;

  const { extracted, remaining } = extractNodeById(nodes, draggedId);
  if (!extracted) return nodes;

  if (mode === "inside") {
    return insertNodeIntoFolder(remaining, targetId, extracted);
  }

  const insertBefore = (list: ServiceNode[]): ServiceNode[] => {
    const out: ServiceNode[] = [];
    for (const node of list) {
      if (node.id === targetId) {
        out.push(extracted);
      }
      if (isFolderNode(node)) {
        out.push({ ...node, children: insertBefore(node.children) });
      } else {
        out.push(node);
      }
    }
    return out;
  };

  return insertBefore(remaining);
}

export function moveLeafToFolder(
  nodes: ServiceNode[],
  nodeId: string,
  targetFolderId: string | null
): ServiceNode[] {
  if (targetFolderId && isDescendantOrSelf(nodes, nodeId, targetFolderId)) {
    return nodes;
  }
  const { extracted, remaining } = extractNodeById(nodes, nodeId);
  if (!extracted) return nodes;
  return insertNodeIntoFolder(remaining, targetFolderId, extracted);
}

export function toggleFolderCollapsed(
  nodes: ServiceNode[],
  folderId: string
): ServiceNode[] {
  return updateNodeById(nodes, folderId, (node) =>
    isFolderNode(node) ? { ...node, collapsed: !node.collapsed } : node
  );
}

/**
 * Ensures any legacy flat ServicePlan items array is cleanly wrapped in a folder
 * if it contains no folders at all, while preserving tree-structured plans as-is.
 */
export function ensureTreeItems(items: ServiceNode[]): ServiceNode[] {
  if (items.length === 0) return [];
  const hasFolder = items.some((n) => n.type === "folder");
  if (hasFolder) return items;
  return [
    {
      id: `folder-imported-${Date.now()}`,
      type: "folder",
      name: "Service Items",
      color: "amber",
      collapsed: false,
      children: items,
    },
  ];
}
