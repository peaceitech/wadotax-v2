import { createContext, useContext } from "react";

/*
 * Shared by the staff screens:
 *   user, summary          useRequest results
 *   revision, refresh()    changes when records change; include it in keys
 *   openPanel(panel), closePanel()
 *   notify(message)        short confirmation at the bottom of the screen
 *   can(permission)        whether to offer an action. The server decides.
 *   beforeLeaveRef            optional confirmation for programmatic navigation
 *   sidebarSlot            where an intake shows its steps, or null
 *   previousHref           the staff page before this one, or null
 */
export const StaffContext = createContext(null);
export const useStaff = () => useContext(StaffContext);
