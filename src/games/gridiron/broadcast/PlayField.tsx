import { FieldView, type FieldViewProps } from "../FieldView";

/**
 * The one place the game day screen draws the field. A 3D view with the same props can stand in here;
 * nothing else on the screen knows how the field is drawn.
 */
export function PlayField(props: FieldViewProps) {
  return <FieldView {...props} />;
}
