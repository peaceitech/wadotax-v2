import { createContext, useContext } from "react";

/*
 * Shared by the staff screens:
 *   user, summary          useRequest results
 *   revision, refresh()    changes when records change; include it in keys
 *   openPanel(panel), closePanel()
 *   notify(message)        short confirmation at the bottom of the screen
 */
export const StaffContext = createContext(null);
export const useStaff = () => useContext(StaffContext);
