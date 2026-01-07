/* eslint-disable react-hooks/rules-of-hooks */
import styles from "./styles.module.css";
import getClassNameFactory from "../../lib/get-class-name-factory";
import { ComponentConfig } from "../../types";
import { ItemSelector } from "../../lib/data/get-item";
import { scrollIntoView } from "../../lib/scroll-into-view";
import { ChevronDown, LayoutGrid, Layers, Type } from "lucide-react";
import { rootAreaId, rootDroppableId } from "../../lib/root-droppable-id";
import { memo, useCallback, useContext, useMemo } from "react";
import { ZoneStoreContext } from "../DropZone/context";
import { getFrame } from "../../lib/get-frame";
import { onScrollEnd } from "../../lib/on-scroll-end";
import { useAppStore, useAppStoreApi } from "../../store";
import { useContextStore } from "../../lib/use-context-store";

const getClassName = getClassNameFactory("LayerTree", styles);
const getClassNameLayer = getClassNameFactory("Layer", styles);

const Layer = memo(function Layer({
  index,
  itemId,
  zoneCompound,
}: {
  index: number;
  itemId: string;
  zoneCompound: string;
}) {
  const appStoreApi = useAppStoreApi();
  const dispatch = appStoreApi.getState().dispatch;

  const config = useAppStore((s) => s.config);
  const itemSelector = useAppStore((s) => s.state.ui.itemSelector);
  const selectedItemId = useAppStore((s) => s.selectedItem?.props.id);
  const nodeData = useAppStore((s) => s.state.indexes.nodes[itemId]);
  const selectedPath = useAppStore((s) => {
    const selectedData = s.state.indexes.nodes[s.selectedItem?.props.id ?? ""];
    return selectedData?.path;
  });
  // Subscribe to the zones object (stable reference), compute keys in useMemo
  const zones = useAppStore((s) => s.state.indexes.zones);

  const childIsSelected = useMemo(
    () =>
      selectedPath?.some((candidate) => {
        const [candidateId] = candidate.split(":");
        return candidateId === itemId;
      }) ?? false,
    [selectedPath, itemId]
  );

  const zonesForItem = useMemo(
    () => Object.keys(zones).filter((z) => z.split(":")[0] === itemId),
    [zones, itemId]
  );

  const setItemSelector = useCallback(
    (itemSelector: ItemSelector | null) => {
      dispatch({ type: "setUi", ui: { itemSelector } });
    },
    [dispatch]
  );

  const isSelected =
    selectedItemId === itemId ||
    (itemSelector && itemSelector.zone === rootDroppableId && !zoneCompound);

  const containsZone = zonesForItem.length > 0;

  const zoneStore = useContext(ZoneStoreContext);
  const isHovering = useContextStore(
    ZoneStoreContext,
    (s) => s.hoveringComponent === itemId
  );

  const componentConfig: ComponentConfig | undefined =
    config.components[nodeData.data.type];
  const label = componentConfig?.["label"] ?? nodeData.data.type.toString();

  return (
    <li
      className={getClassNameLayer({
        isSelected,
        isHovering,
        containsZone,
        childIsSelected,
      })}
    >
      <div className={getClassNameLayer("inner")}>
        <button
          type="button"
          className={getClassNameLayer("clickable")}
          onClick={() => {
            if (isSelected) {
              setItemSelector(null);
              return;
            }

            const frame = getFrame();

            const el = frame?.querySelector(
              `[data-puck-component="${itemId}"]`
            );

            if (!el) {
              setItemSelector({
                index,
                zone: zoneCompound,
              });
              return;
            }

            scrollIntoView(el as HTMLElement);

            onScrollEnd(frame, () => {
              setItemSelector({
                index,
                zone: zoneCompound,
              });
            });
          }}
          onMouseEnter={(e) => {
            e.stopPropagation();
            zoneStore.setState({ hoveringComponent: itemId });
          }}
          onMouseLeave={(e) => {
            e.stopPropagation();
            zoneStore.setState({ hoveringComponent: null });
          }}
        >
          {containsZone && (
            <div
              className={getClassNameLayer("chevron")}
              title={isSelected ? "Collapse" : "Expand"}
            >
              <ChevronDown size="12" />
            </div>
          )}
          <div className={getClassNameLayer("title")}>
            <div className={getClassNameLayer("icon")}>
              {nodeData.data.type === "Text" ||
              nodeData.data.type === "Heading" ? (
                <Type size="16" />
              ) : (
                <LayoutGrid size="16" />
              )}
            </div>
            <div className={getClassNameLayer("name")}>{label}</div>
          </div>
        </button>
      </div>
      {containsZone &&
        zonesForItem.map((subzone) => (
          <div key={subzone} className={getClassNameLayer("zones")}>
            <LayerTree zoneCompound={subzone} />
          </div>
        ))}
    </li>
  );
});

export const LayerTree = ({
  label: _label,
  zoneCompound,
}: {
  label?: string;
  zoneCompound: string;
}) => {
  // Use slot label if provided
  const label = useAppStore((s) => {
    if (_label) return _label;

    if (zoneCompound === rootDroppableId) return;

    const [componentId, slotId] = zoneCompound.split(":");

    const componentType = s.state.indexes.nodes[componentId]?.data.type;

    const configForComponent =
      componentType && componentType !== rootAreaId
        ? s.config.components[componentType]
        : s.config.root;

    return configForComponent?.fields?.[slotId]?.label ?? slotId;
  });

  const contentIds = useAppStore(
    (s) => s.state.indexes.zones[zoneCompound]?.contentIds ?? []
  );

  return (
    <>
      {label && (
        <div className={getClassName("zoneTitle")}>
          <div className={getClassName("zoneIcon")}>
            <Layers size="16" />
          </div>
          {label}
        </div>
      )}
      <ul className={getClassName()}>
        {contentIds.length === 0 && (
          <div className={getClassName("helper")}>No items</div>
        )}
        {contentIds.map((itemId, i) => {
          return (
            <Layer
              index={i}
              itemId={itemId}
              zoneCompound={zoneCompound}
              key={itemId}
            />
          );
        })}
      </ul>
    </>
  );
};
