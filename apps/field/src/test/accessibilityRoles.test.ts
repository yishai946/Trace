// @vitest-environment node
/// <reference types="node" />
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/** The values React Native's Android `AccessibilityRole` accepts; any other crashes the app when the view renders. */
const ANDROID_ROLES = new Set(
  (
    'none button dropdownlist togglebutton link search image imagebutton keyboardkey text adjustable summary header ' +
    'alert checkbox combobox menu menubar menuitem progressbar radio radiogroup scrollbar spinbutton switch tab ' +
    'tabbar tablist timer list grid pager scrollview horizontalscrollview viewgroup webview drawerlayout ' +
    'slidingdrawer iconmenu toolbar'
  ).split(' '),
);

const src = fileURLToPath(new URL('../', import.meta.url));

describe('accessibilityRole in the Field app', () => {
  it('uses only values Android accepts (web-only ones go in `role`)', () => {
    const invalid = readdirSync(src, { recursive: true, encoding: 'utf8' })
      .filter((file) => file.endsWith('.tsx') && !file.endsWith('.test.tsx'))
      .flatMap((file) =>
        // Every quoted value of the attribute, so both branches of a `{a ? 'x' : 'y'}` are checked.
        [...readFileSync(`${src}${file}`, 'utf8').matchAll(/accessibilityRole=("[^"]*"|\{[^}]*\})/g)]
          .flatMap((attribute) => [...(attribute[1] ?? '').matchAll(/["']([\w-]+)["']/g)])
          .map((match) => match[1] ?? '')
          .filter((role) => !ANDROID_ROLES.has(role))
          .map((role) => `${file}: ${role}`),
      );
    expect(invalid).toEqual([]);
  });
});
