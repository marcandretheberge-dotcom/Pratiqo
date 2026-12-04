/** CSS classes shared by the Yo shells. Their font faces are served locally. */

type YoAppFontToken = Readonly<{
  className: string;
  variable: string;
}>;

export const appDisplayFont: YoAppFontToken = {
  className: "font-yo-app-display",
  variable: "yo-app-display-font-variable",
};

export const appScriptFont: YoAppFontToken = {
  className: "font-yo-app-script",
  variable: "yo-app-script-font-variable",
};
