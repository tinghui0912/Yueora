import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import parser from '@babel/parser';
import traverseModule from '@babel/traverse';
import {
  NUMIS_REFERENCE_META,
  YUEORA_AUTHORIZED_RECIPES,
  ELEVATION_SHADOW_TOKENS,
  RETIRED_YUEORA_PATTERNS,
  EXTERNAL_BRAND_EXCEPTIONS,
  COMPONENT_PROVENANCE_INDEX,
  NON_VISUAL_UTILITY_COMPONENTS,
} from './numis-visual-provenance-manifest.mjs';

const traverse = traverseModule.default || traverseModule;

const VALID_MAPPING_TYPES = new Set(['exact', 'semantic-alias', 'structural-adaptation']);

const FROZEN_FIXTURES_DIR = path.resolve('scripts/fixtures/numis-frozen');
const FROZEN_METADATA_PATH = path.join(FROZEN_FIXTURES_DIR, 'metadata.json');

export function isTypographyStructuralText(cls) {
  if (/^text-(xs|sm|base|lg|[2-9]?xl)$/.test(cls)) return true;
  if (/^text-(left|center|right|justify|start|end)$/.test(cls)) return true;
  if (/^text-(wrap|nowrap|balance|pretty|ellipsis|clip)$/.test(cls)) return true;
  return false;
}

export function parseTailwindToken(token) {
  if (!token || typeof token !== 'string') return { modifiers: [], base: '' };
  const parts = [];
  let current = '';
  let bracketDepth = 0;
  for (let i = 0; i < token.length; i++) {
    const ch = token[i];
    if (ch === '[') {
      bracketDepth++;
      current += ch;
    } else if (ch === ']') {
      if (bracketDepth > 0) bracketDepth--;
      current += ch;
    } else if (ch === ':' && bracketDepth === 0) {
      parts.push(current);
      current = '';
    } else {
      current += ch;
    }
  }
  parts.push(current);
  const base = parts.pop() || '';
  const modifiers = parts;
  return { modifiers, base };
}

export function isNonVisualInfrastructure(base) {
  if (!base) return false;
  if (base.startsWith('cursor-')) return true;
  if (base.startsWith('pointer-events-')) return true;
  if (base === 'outline-none') return true;
  if (base.startsWith('ring-offset-')) return true;
  if (base === 'select-none' || base === 'touch-none' || base === 'no-scrollbar' || base === 'appearance-none') return true;
  // Standard Radix UI portal animation boilerplate (when not part of a component motion recipe)
  if (
    base === 'animate-in' ||
    base === 'animate-out' ||
    base.startsWith('fade-in-') ||
    base.startsWith('fade-out-') ||
    base.startsWith('zoom-in-') ||
    base.startsWith('zoom-out-') ||
    base.startsWith('slide-in-') ||
    base.startsWith('slide-out-')
  ) {
    return true;
  }
  return false;
}

export function isProtectedBase(base) {
  if (!base || typeof base !== 'string') return false;
  if (isNonVisualInfrastructure(base)) return false;

  // Chromatic
  if (
    base.startsWith('bg-') ||
    base.startsWith('from-') ||
    base.startsWith('via-') ||
    base.startsWith('to-') ||
    base.startsWith('ring-') ||
    base.startsWith('fill-') ||
    base.startsWith('stroke-')
  ) {
    return true;
  }

  if (base === 'border' || base === 'border-2' || base.startsWith('border-')) {
    return true;
  }

  if (base.startsWith('text-')) {
    return !isTypographyStructuralText(base);
  }

  // Elevation / visibility
  if (base === 'shadow' || base.startsWith('shadow-') || base.startsWith('opacity-')) {
    return true;
  }

  // Motion / transform
  if (
    base.startsWith('transition') || // transition, transition-all, transition-colors, transition-transform, etc.
    base.startsWith('animate-') ||
    base.startsWith('duration-') ||
    base.startsWith('ease-') ||
    base.startsWith('scale-') ||
    base.startsWith('-scale-') ||
    base.startsWith('translate-') ||
    base.startsWith('-translate-') ||
    base.startsWith('rotate-') ||
    base.startsWith('-rotate-')
  ) {
    return true;
  }

  if (base === 'destructive' || base === 'underline' || base.startsWith('underline-')) {
    return true;
  }

  return false;
}

export function isNativeVisualToken(token) {
  if (!token || typeof token !== 'string') return false;
  const { modifiers, base } = parseTailwindToken(token);
  if (!base) return false;
  if (isNonVisualInfrastructure(base)) return false;
  if (isProtectedBase(base)) return true;
  if (base === 'rounded' || base.startsWith('rounded-')) return true;
  if (base === 'backdrop-blur' || base.startsWith('backdrop-')) return true;
  if (base.startsWith('accent-') || base.startsWith('decoration-')) return true;
  if (base.startsWith('divide-line-') || base.startsWith('divide-brand') || base.startsWith('divide-danger')) return true;
  const hasStateModifier = modifiers.some((m) =>
    /^(?:hover|focus|focus-visible|focus-within|active|disabled|group-hover|group-focus|group-focus-within|peer-disabled|data-\[state=)/.test(m)
  );
  if (hasStateModifier) return true;
  return false;
}

export function isControlInfrastructure(token) {
  if (!token || typeof token !== 'string') return true;
  const { base } = parseTailwindToken(token);
  return isNonVisualInfrastructure(base);
}

export function isProtectedToken(token) {
  if (!token || typeof token !== 'string') return false;
  const { base } = parseTailwindToken(token);
  return isProtectedBase(base);
}

export function getProtectedSemanticCategory(token) {
  if (!token || typeof token !== 'string') return null;
  const { modifiers, base } = parseTailwindToken(token);
  if (!isProtectedBase(base)) return null;

  let category = '';
  if (base.startsWith('bg-') || base.startsWith('from-') || base.startsWith('via-') || base.startsWith('to-')) {
    category = 'bg';
  } else if (base.startsWith('text-') && !isTypographyStructuralText(base)) {
    category = 'text';
  } else if (base === 'border' || base === 'border-2' || base.startsWith('border-')) {
    category = 'border';
  } else if (base.startsWith('ring-')) {
    category = 'ring';
  } else if (base === 'shadow' || base.startsWith('shadow-')) {
    category = 'shadow';
  } else if (base.startsWith('opacity-')) {
    category = 'opacity';
  } else if (base.startsWith('transition')) {
    category = 'transition';
  } else if (base.startsWith('duration-') || base.startsWith('ease-')) {
    category = 'motion-timing';
  } else if (base.includes('scale-') || base.includes('translate-') || base.includes('rotate-')) {
    category = 'transform';
  } else if (base.startsWith('fill-') || base.startsWith('stroke-')) {
    category = 'fill-stroke';
  } else if (base === 'underline' || base.startsWith('underline-')) {
    category = 'underline';
  } else {
    category = 'other-visual';
  }

  const normalizedMods = modifiers.map((mod) => {
    if (mod === 'focus-visible' || mod === 'focus') return 'focus';
    if (mod === 'data-[placeholder]' || mod === 'placeholder') return 'placeholder';
    if (
      mod === 'data-[state=checked]' ||
      mod === 'data-[state=on]' ||
      mod === 'data-[state=active]' ||
      mod === 'data-[state=open]'
    ) {
      return 'state-active';
    }
    if (mod === 'data-[state=unchecked]' || mod === 'data-[state=closed]') return 'state-inactive';
    if (mod === 'disabled' || mod === 'data-[disabled]') return 'disabled';
    if (mod === 'group-[.destructive]') return 'group-destructive';
    return mod;
  });

  normalizedMods.sort();
  const modKey = normalizedMods.length > 0 ? normalizedMods.join(':') : 'resting';
  return `${modKey}::${category}`;
}

function extractStringsFromNode(node, constMap = null, visitedIds = new Set()) {
  const res = [];
  if (!node) return res;
  if (node.type === 'StringLiteral') {
    res.push(node.value);
  } else if (node.type === 'Identifier' && constMap && constMap.has(node.name) && !visitedIds.has(node.name)) {
    visitedIds.add(node.name);
    res.push(...extractStringsFromNode(constMap.get(node.name), constMap, visitedIds));
  } else if (node.type === 'TemplateLiteral') {
    for (const q of node.quasis) {
      if (q.value?.raw) res.push(q.value.raw);
    }
  } else if (node.type === 'JSXExpressionContainer') {
    res.push(...extractStringsFromNode(node.expression, constMap, visitedIds));
  } else if (node.type === 'ConditionalExpression') {
    res.push(...extractStringsFromNode(node.consequent, constMap, visitedIds));
    res.push(...extractStringsFromNode(node.alternate, constMap, visitedIds));
  } else if (node.type === 'LogicalExpression') {
    res.push(...extractStringsFromNode(node.right, constMap, visitedIds));
  } else if (node.type === 'CallExpression') {
    for (const arg of node.arguments) {
      res.push(...extractStringsFromNode(arg, constMap, visitedIds));
    }
  } else if (node.type === 'ArrowFunctionExpression' || node.type === 'FunctionExpression') {
    res.push(...extractStringsFromNode(node.body, constMap, visitedIds));
  } else if (node.type === 'BlockStatement') {
    for (const stmt of node.body) {
      if (stmt.type === 'ReturnStatement') {
        res.push(...extractStringsFromNode(stmt.argument, constMap, visitedIds));
      }
    }
  }
  return res;
}

function findObjectProp(objNode, keyName) {
  if (!objNode || objNode.type !== 'ObjectExpression') return null;
  for (const prop of objNode.properties) {
    if (prop.type === 'ObjectProperty') {
      const k = prop.key.type === 'Identifier' ? prop.key.name : prop.key.value;
      if (k === keyName || String(k) === String(keyName)) {
        return prop.value;
      }
    }
  }
  return null;
}

/**
 * Extracts exact recipe unit tokens from an owner file using AST parsing.
 * Restricts extraction strictly to the declared ownerUnit node.
 * Zero whole-file fallback: fails closed if the unit cannot be resolved.
 *
 * @param {string} filePath
 * @param {string} fileContent
 * @param {Object} recipe
 * @returns {Set<string>}
 */
export function extractRecipeUnitTokens(filePath, fileContent, recipe) {
  const normPath = filePath.replace(/\\/g, '/');
  const unitDef = recipe.ownerUnits ? recipe.ownerUnits[normPath] : recipe.ownerUnit;
  if (!unitDef) {
    throw new Error(`Visual recipe '${recipe.id}' does not declare an ownerUnit for owner '${normPath}'. Fail closed.`);
  }

  const ast = parser.parse(fileContent, { sourceType: 'module', plugins: ['jsx'] });
  const rawTokens = new Set();
  const constMap = new Map();
  for (const stmt of ast.program.body) {
    if (stmt.type === 'VariableDeclaration' && stmt.kind === 'const') {
      for (const d of stmt.declarations) {
        if (d.id?.type === 'Identifier' && d.init) {
          constMap.set(d.id.name, d.init);
        }
      }
    }
  }

  function addString(str) {
    if (!str) return;
    str.trim().split(/\s+/).forEach((t) => {
      if (!t) return;
      if (unitDef.prefixFilter) {
        if (t.startsWith(unitDef.prefixFilter)) {
          if (unitDef.stripPrefix) {
            rawTokens.add(t.slice(unitDef.prefixFilter.length));
          } else {
            rawTokens.add(t);
          }
        }
      } else {
        rawTokens.add(t);
      }
    });
  }

  function addNode(node) {
    extractStringsFromNode(node, constMap).forEach(addString);
  }

  if (unitDef.type === 'cva-base') {
    let matchedVar = 0;
    traverse(ast, {
      VariableDeclarator(p) {
        if (p.node.id?.name === unitDef.variable) {
          matchedVar++;
          const init = p.node.init;
          if (init?.type === 'CallExpression' && init.callee?.name === 'cva' && init.arguments[0]) {
            addNode(init.arguments[0]);
          }
        }
      },
    });
    if (matchedVar === 0) throw new Error(`cva-base variable not found: ${unitDef.variable}`);
    if (matchedVar > 1) throw new Error(`Ambiguous cva-base variable matches (${matchedVar}): ${unitDef.variable}`);
  } else if (unitDef.type === 'cva-variant') {
    let matched = 0;
    traverse(ast, {
      VariableDeclarator(p) {
        if (p.node.id?.name === unitDef.variable) {
          const init = p.node.init;
          if (init?.type === 'CallExpression' && init.callee?.name === 'cva') {
            const config = init.arguments[1];
            if (config?.type === 'ObjectExpression') {
              const variants = findObjectProp(config, 'variants');
              if (variants) {
                const group = findObjectProp(variants, unitDef.variantGroup);
                if (group) {
                  const val = findObjectProp(group, unitDef.key);
                  if (val) {
                    matched++;
                    addNode(val);
                  }
                }
              }
            }
          }
        }
      },
    });
    if (matched === 0) throw new Error(`cva-variant not found: ${unitDef.variable}.${unitDef.variantGroup}.${unitDef.key}`);
    if (matched > 1) throw new Error(`Ambiguous cva-variant matches (${matched}): ${unitDef.variable}.${unitDef.variantGroup}.${unitDef.key}`);
  } else if (unitDef.type === 'cva-variant-composite') {
    let matchedVar = 0;
    traverse(ast, {
      VariableDeclarator(p) {
        if (p.node.id?.name === unitDef.variable) {
          matchedVar++;
          const init = p.node.init;
          if (init?.type === 'CallExpression' && init.callee?.name === 'cva') {
            if (unitDef.includeBase && init.arguments[0]) {
              addNode(init.arguments[0]);
            }
            const config = init.arguments[1];
            if (config?.type === 'ObjectExpression') {
              const variants = findObjectProp(config, 'variants');
              if (variants) {
                for (const v of unitDef.variants) {
                  const group = findObjectProp(variants, v.group);
                  if (!group) throw new Error(`Variant group not found: ${v.group}`);
                  const val = findObjectProp(group, v.key);
                  if (!val) throw new Error(`Variant key not found: ${v.group}.${v.key}`);
                  addNode(val);
                }
              }
            }
          }
        }
      },
    });
    if (matchedVar === 0) throw new Error(`Variable not found: ${unitDef.variable}`);
    if (matchedVar > 1) throw new Error(`Ambiguous variable matches (${matchedVar}): ${unitDef.variable}`);
  } else if (unitDef.type === 'object-property') {
    let matched = 0;
    traverse(ast, {
      VariableDeclarator(p) {
        if (p.node.id?.name === unitDef.variable) {
          const init = p.node.init;
          if (init?.type === 'ObjectExpression') {
            const val = findObjectProp(init, unitDef.key);
            if (val) {
              matched++;
              addNode(val);
            }
          }
        }
      },
    });
    if (matched === 0) throw new Error(`object-property not found: ${unitDef.variable}.${unitDef.key}`);
    if (matched > 1) throw new Error(`Ambiguous object-property matches (${matched}): ${unitDef.variable}.${unitDef.key}`);
  } else if (unitDef.type === 'jsx-component') {
    let compPath = null;
    traverse(ast, {
      VariableDeclarator(p) {
        if (p.node.id?.name === unitDef.component) {
          compPath = p;
        }
      },
      FunctionDeclaration(p) {
        if (p.node.id?.name === unitDef.component) {
          compPath = p;
        }
      },
    });

    if (!compPath) throw new Error(`Component definition not found: ${unitDef.component}`);

    function getTagName(node) {
      if (node.name?.type === 'JSXIdentifier') return node.name.name;
      if (node.name?.type === 'JSXMemberExpression') {
        const obj = node.name.object?.name || (node.name.object?.property && `${node.name.object.object?.name}.${node.name.object.property.name}`);
        return `${obj}.${node.name.property?.name}`;
      }
      return '';
    }

    if (unitDef.target) {
      let matchedElements = [];
      compPath.traverse({
        JSXOpeningElement(p) {
          const name = getTagName(p.node);
          if (name === unitDef.target) {
            if (unitDef.attributes) {
              const matchesAll = Object.entries(unitDef.attributes).every(([attrK, attrV]) => {
                const found = p.node.attributes?.find(
                  (a) => a.type === 'JSXAttribute' && a.name?.name === attrK
                );
                if (!found) return false;
                if (found.value?.type === 'StringLiteral') {
                  return found.value.value === attrV;
                }
                return false;
              });
              if (matchesAll) matchedElements.push(p);
            } else {
              matchedElements.push(p);
            }
          }
        },
      });

      if (matchedElements.length === 0) {
        throw new Error(`Target JSX element <${unitDef.target}> matching constraints not found in ${unitDef.component}. Fail closed.`);
      }
      if (matchedElements.length > 1) {
        throw new Error(`Ambiguous JSX element matches (${matchedElements.length}) for <${unitDef.target}> in ${unitDef.component}. Fail closed.`);
      }

      const el = matchedElements[0];
      const attrName = unitDef.attribute || 'className';
      const attr = el.node.attributes?.find((a) => a.type === 'JSXAttribute' && a.name?.name === attrName);
      if (!attr) throw new Error(`Attribute ${attrName} not found on <${unitDef.target}> in ${unitDef.component}`);

      if (attr.value?.type === 'StringLiteral') {
        addString(attr.value.value);
      } else if (attr.value?.type === 'JSXExpressionContainer') {
        const expr = attr.value.expression;
        if (expr.type === 'CallExpression' && expr.callee?.name === 'cn' && typeof unitDef.cnArgumentIndex === 'number') {
          addNode(expr.arguments[unitDef.cnArgumentIndex]);
        } else if ((expr.type === 'ArrowFunctionExpression' || expr.type === 'FunctionExpression') && typeof unitDef.cnArgumentIndex === 'number') {
          const body = expr.body;
          if (body.type === 'CallExpression' && body.callee?.name === 'cn') {
            addNode(body.arguments[unitDef.cnArgumentIndex]);
          } else {
            addNode(body);
          }
        } else {
          addNode(expr);
        }
      }
    } else {
      compPath.traverse({
        JSXAttribute(p) {
          if (p.node.name?.name === 'className') {
            addNode(p.node.value);
          }
        },
      });
    }
  } else if (unitDef.type === 'jsx-component-group') {
    for (const compName of unitDef.components) {
      let compPath = null;
      traverse(ast, {
        VariableDeclarator(p) {
          if (p.node.id?.name === compName) compPath = p;
        },
        FunctionDeclaration(p) {
          if (p.node.id?.name === compName) compPath = p;
        },
      });
      if (!compPath) throw new Error(`Component in group not found: ${compName}`);
      compPath.traverse({
        JSXAttribute(p) {
          if (p.node.name?.name === 'className') {
            if (compName === 'SegmentedControlItem' && unitDef.targetItemExpr) {
              const expr = p.node.value?.expression;
              if (expr?.type === 'CallExpression' && expr.callee?.name === 'cn') {
                addNode(expr.arguments[0]);
                addNode(expr.arguments[1]);
              }
            } else {
              addNode(p.node.value);
            }
          }
        },
      });
    }
    if (Array.isArray(unitDef.cvaVariants)) {
      for (const cv of unitDef.cvaVariants) {
        let matched = 0;
        traverse(ast, {
          VariableDeclarator(p) {
            if (p.node.id?.name === cv.variable) {
              const init = p.node.init;
              if (init?.type === 'CallExpression' && init.callee?.name === 'cva') {
                const config = init.arguments[1];
                if (config?.type === 'ObjectExpression') {
                  const variants = findObjectProp(config, 'variants');
                  if (variants) {
                    const group = findObjectProp(variants, cv.variantGroup);
                    if (group) {
                      const val = findObjectProp(group, cv.key);
                      if (val) {
                        matched++;
                        addNode(val);
                      }
                    }
                  }
                }
              }
            }
          },
        });
        if (matched === 0) throw new Error(`cva-variant not found: ${cv.variable}.${cv.variantGroup}.${cv.key}`);
        if (matched > 1) throw new Error(`Ambiguous cva-variant matches (${matched}): ${cv.variable}.${cv.variantGroup}.${cv.key}`);
      }
    }
  } else if (unitDef.type === 'native-component-module') {
    const inspect = extractNativeModuleVisualInspection(normPath, fileContent, recipe);
    for (const tok of inspect.allTokens) {
      rawTokens.add(tok);
    }
  } else {
    throw new Error(`Unsupported ownerUnit type '${unitDef.type}' for recipe '${recipe.id}'`);
  }

  return rawTokens;
}

const VALID_CLASS_PROP_PASSTHROUGHS = new Set(['className', 'cls', 'containerClassName', 'itemClassName']);

/**
 * Full AST visual extractor for native Yueora component modules.
 * Resolves multi-hop const bindings, CVA calls, template literals, ternaries, logicals, cn/clsx,
 * detects unanalyzable dynamic className expressions, and audits inline style & spread attributes.
 */
export function extractNativeModuleVisualInspection(filePath, fileContent, recipe = {}) {
  const normPath = filePath.replace(/\\/g, '/');
  const ast = parser.parse(fileContent, { sourceType: 'module', plugins: ['jsx', 'typescript'] });

  const cvaHelpers = new Set();
  const constBindings = new Map();

  function evalNodeToStrings(node, depth = 0, outDynamic = []) {
    const out = [];
    if (!node || depth > 8) return out;
    if (node.type === 'StringLiteral') {
      out.push(node.value);
    } else if (node.type === 'TemplateLiteral') {
      for (const q of node.quasis) {
        if (q.value?.raw) out.push(q.value.raw);
      }
      for (const ex of node.expressions) {
        out.push(...evalNodeToStrings(ex, depth + 1, outDynamic));
      }
    } else if (node.type === 'JSXExpressionContainer') {
      out.push(...evalNodeToStrings(node.expression, depth + 1, outDynamic));
    } else if (node.type === 'ConditionalExpression') {
      out.push(...evalNodeToStrings(node.consequent, depth + 1, outDynamic));
      out.push(...evalNodeToStrings(node.alternate, depth + 1, outDynamic));
    } else if (node.type === 'LogicalExpression') {
      if (node.operator === '&&') {
        out.push(...evalNodeToStrings(node.right, depth + 1, outDynamic));
      } else {
        out.push(...evalNodeToStrings(node.left, depth + 1, outDynamic));
        out.push(...evalNodeToStrings(node.right, depth + 1, outDynamic));
      }
    } else if (node.type === 'ArrayExpression') {
      for (const el of node.elements) {
        out.push(...evalNodeToStrings(el, depth + 1, outDynamic));
      }
    } else if (node.type === 'ObjectExpression') {
      for (const prop of node.properties) {
        if (prop.type === 'ObjectProperty') {
          if (prop.value?.type === 'BooleanLiteral' || prop.value?.type === 'Identifier' || prop.value?.type === 'BinaryExpression') {
            if (prop.key?.type === 'StringLiteral') out.push(prop.key.value);
            else if (prop.key?.type === 'Identifier') out.push(prop.key.name);
          } else {
            out.push(...evalNodeToStrings(prop.value, depth + 1, outDynamic));
            if (prop.key?.type === 'StringLiteral' && /\s|bg-|text-|border|rounded|hover:|focus/.test(prop.key.value)) {
              out.push(prop.key.value);
            }
          }
        }
      }
    } else if (node.type === 'CallExpression') {
      const callee = node.callee?.name;
      if (callee === 'cn' || callee === 'clsx' || callee === 'cva' || cvaHelpers.has(callee)) {
        for (const arg of node.arguments) {
          out.push(...evalNodeToStrings(arg, depth + 1, outDynamic));
        }
      } else {
        outDynamic.push({ type: 'call', detail: callee || 'CallExpression', line: node.loc?.start?.line || 1 });
      }
    } else if (node.type === 'Identifier') {
      if (node.name === 'undefined') {
        // Explicit no-class fallback
      } else if (VALID_CLASS_PROP_PASSTHROUGHS.has(node.name) && recipe.allowedDynamicExceptions?.classNameProps !== false) {
        // Allowed prop forwarding
      } else if (constBindings.has(node.name)) {
        out.push(...evalNodeToStrings(constBindings.get(node.name), depth + 1, outDynamic));
      } else if (recipe.allowedDynamicExceptions?.classNames?.includes(node.name)) {
        // Explicitly allowlisted dynamic variable
      } else {
        outDynamic.push({ type: 'identifier', detail: node.name, line: node.loc?.start?.line || 1 });
      }
    } else if (node.type === 'MemberExpression') {
      const rootObj = node.object?.type === 'Identifier' ? node.object.name : null;
      const propName = node.property?.type === 'Identifier' && !node.computed ? node.property.name : null;
      if (rootObj && (rootObj === 'props' || rootObj === 'rest') && VALID_CLASS_PROP_PASSTHROUGHS.has(propName)) {
        // Allowed props.className forwarding
      } else if (rootObj && constBindings.has(rootObj)) {
        const bound = constBindings.get(rootObj);
        if (bound.type === 'ObjectExpression' && propName) {
          const found = findObjectProp(bound, propName);
          if (found) out.push(...evalNodeToStrings(found, depth + 1, outDynamic));
          else out.push(...evalNodeToStrings(bound, depth + 1, outDynamic));
        } else if (bound.type === 'MemberExpression' && bound.object?.type === 'Identifier' && constBindings.has(bound.object.name)) {
          out.push(...evalNodeToStrings(constBindings.get(bound.object.name), depth + 1, outDynamic));
        } else {
          out.push(...evalNodeToStrings(bound, depth + 1, outDynamic));
        }
      } else {
        outDynamic.push({ type: 'member', detail: rootObj ? `${rootObj}.${propName || '?'}` : 'MemberExpression', line: node.loc?.start?.line || 1 });
      }
    } else if (node.type === 'NullLiteral' || node.type === 'BooleanLiteral' || node.type === 'NumericLiteral') {
      // Safe non-string literals
    } else if (node.type === 'ArrowFunctionExpression' || node.type === 'FunctionExpression') {
      if (node.body?.type === 'BlockStatement') {
        for (const stmt of node.body.body) {
          if (stmt.type === 'ReturnStatement') out.push(...evalNodeToStrings(stmt.argument, depth + 1, outDynamic));
        }
      } else {
        out.push(...evalNodeToStrings(node.body, depth + 1, outDynamic));
      }
    } else if (node.type === 'TSAsExpression' || node.type === 'ParenthesizedExpression') {
      out.push(...evalNodeToStrings(node.expression, depth + 1, outDynamic));
    } else {
      outDynamic.push({ type: node.type, detail: node.type, line: node.loc?.start?.line || 1 });
    }
    return out;
  }

  traverse(ast, {
    VariableDeclarator(p) {
      if (p.node.id?.type === 'Identifier' && p.node.init) {
        const name = p.node.id.name;
        if (p.node.init.type === 'CallExpression' && p.node.init.callee?.name === 'cva') {
          cvaHelpers.add(name);
        }
        if (!constBindings.has(name)) {
          constBindings.set(name, p.node.init);
        }
      }
    },
  });

  const allTokens = new Set();
  const visualTokens = new Set();
  const dynamicClassViolations = [];
  const inlineStyleViolations = [];
  const spreadViolations = [];

  const allowedStylePropsSet = new Set(
    recipe.allowedDynamicExceptions?.styleProps?.[normPath] ||
      recipe.allowedDynamicExceptions?.styleProps?.['*'] ||
      []
  );
  const allowedSpreadsSet = new Set(recipe.allowedDynamicExceptions?.spreads || []);

  function addRawString(str) {
    if (!str || typeof str !== 'string') return;
    for (const tok of str.trim().split(/\s+/)) {
      if (!tok) continue;
      allTokens.add(tok);
      if (isNativeVisualToken(tok)) {
        visualTokens.add(tok);
      }
    }
  }

  // Extract from top-level CVA variants and static style maps (ensures all variants are verified!)
  for (const [, initNode] of constBindings) {
    if (initNode.type === 'CallExpression' && initNode.callee?.name === 'cva') {
      evalNodeToStrings(initNode, 0, []).forEach(addRawString);
    }
  }

  traverse(ast, {
    JSXAttribute(p) {
      const attrName = p.node.name?.name;
      const line = p.node.loc?.start?.line || 1;
      if (attrName === 'className') {
        const dyn = [];
        const strs = evalNodeToStrings(p.node.value, 0, dyn);
        strs.forEach(addRawString);
        for (const d of dyn) {
          dynamicClassViolations.push(d);
        }
      } else if (attrName === 'style') {
        const val = p.node.value;
        if (val?.type === 'JSXExpressionContainer') {
          const expr = val.expression;
          if (expr.type === 'ObjectExpression') {
            for (const prop of expr.properties) {
              if (prop.type === 'ObjectProperty') {
                const key = prop.key?.type === 'Identifier' ? prop.key.name : prop.key?.value;
                if (!allowedStylePropsSet.has(key)) {
                  inlineStyleViolations.push({ prop: String(key), line });
                }
              } else if (prop.type === 'SpreadElement') {
                const spreadName = prop.argument?.name || 'spread';
                if (!(spreadName === 'style' && allowedStylePropsSet.has('stylePassthrough'))) {
                  inlineStyleViolations.push({ prop: `...${spreadName}`, line });
                }
              }
            }
          } else if (expr.type === 'Identifier' && expr.name === 'style' && allowedStylePropsSet.has('stylePassthrough')) {
            // Allowed forwardRef style passthrough
          } else if (
            expr.type === 'ConditionalExpression' &&
            allowedStylePropsSet.has('stylePassthrough')
          ) {
            // Allowed conditional style passthrough (e.g. sheet.jsx side === "bottom")
            for (const side of [expr.consequent, expr.alternate]) {
              if (side.type === 'ObjectExpression') {
                for (const prop of side.properties) {
                  if (prop.type === 'ObjectProperty') {
                    const key = prop.key?.type === 'Identifier' ? prop.key.name : prop.key?.value;
                    if (!allowedStylePropsSet.has(key)) inlineStyleViolations.push({ prop: String(key), line });
                  }
                }
              }
            }
          } else {
            inlineStyleViolations.push({ prop: expr.name || expr.type, line });
          }
        } else {
          inlineStyleViolations.push({ prop: 'raw-style', line });
        }
      }
    },
    JSXSpreadAttribute(p) {
      const argName = p.node.argument?.name;
      if (argName !== 'props' && argName !== 'rest' && !allowedSpreadsSet.has(argName)) {
        spreadViolations.push({ name: argName || p.node.argument?.type || 'spread', line: p.node.loc?.start?.line || 1 });
      }
    },
  });

  return {
    allTokens,
    visualTokens,
    dynamicClassViolations,
    inlineStyleViolations,
    spreadViolations,
  };
}

const VALID_ORIGINS = new Set(['numis-reference', 'yueora-native']);
const REQUIRED_PARITY_KEYS = ['rest', 'hover', 'focus', 'active', 'disabled', 'transition', 'transform', 'responsive'];
const REQUIRED_NATIVE_SPEC_KEYS = ['base', 'hover', 'focus', 'active', 'disabled', 'motion', 'responsive'];
const LEGACY_SHADCN_TOKENS = new Set([
  'bg-accent',
  'bg-muted',
  'text-muted-foreground',
  'bg-primary',
  'text-primary',
  'bg-card',
  'bg-background',
  'text-foreground',
  'border-border',
  'border-input',
  'ring-ring',
]);

function readFrozenMetadata(issues, metadataOverride) {
  let frozenMetadata = null;
  if (metadataOverride === 'MISSING') {
    issues.push({
      file: FROZEN_METADATA_PATH,
      line: 1,
      matched: 'metadata.json',
      message: 'Frozen Numis metadata file metadata.json does not exist. Fail closed.',
    });
  } else if (metadataOverride !== null && metadataOverride !== undefined) {
    frozenMetadata = metadataOverride;
  } else if (!fs.existsSync(FROZEN_METADATA_PATH)) {
    issues.push({
      file: FROZEN_METADATA_PATH,
      line: 1,
      matched: 'metadata.json',
      message: 'Frozen Numis metadata file metadata.json does not exist. Fail closed.',
    });
  } else {
    try {
      frozenMetadata = JSON.parse(fs.readFileSync(FROZEN_METADATA_PATH, 'utf8'));
    } catch (e) {
      issues.push({
        file: FROZEN_METADATA_PATH,
        line: 1,
        matched: 'metadata.json',
        message: `Failed to parse frozen Numis metadata: ${e.message}`,
      });
    }
  }

  if (frozenMetadata) {
    if (!frozenMetadata.repository || frozenMetadata.repository !== NUMIS_REFERENCE_META.repository) {
      issues.push({
        file: FROZEN_METADATA_PATH,
        line: 1,
        matched: String(frozenMetadata.repository),
        message: `Frozen metadata repository mismatch (expected ${NUMIS_REFERENCE_META.repository}, got ${frozenMetadata.repository})`,
      });
    }
    if (!frozenMetadata.commit || frozenMetadata.commit !== NUMIS_REFERENCE_META.commit) {
      issues.push({
        file: FROZEN_METADATA_PATH,
        line: 1,
        matched: String(frozenMetadata.commit),
        message: `Frozen metadata commit mismatch (expected ${NUMIS_REFERENCE_META.commit}, got ${frozenMetadata.commit})`,
      });
    }
    const expectedTree = NUMIS_REFERENCE_META.treeSha || NUMIS_REFERENCE_META.tree;
    if (!frozenMetadata.tree || frozenMetadata.tree !== expectedTree) {
      issues.push({
        file: FROZEN_METADATA_PATH,
        line: 1,
        matched: String(frozenMetadata.tree),
        message: `Frozen metadata tree SHA mismatch (expected ${expectedTree}, got ${frozenMetadata.tree})`,
      });
    }
    if (!frozenMetadata.files || typeof frozenMetadata.files !== 'object') {
      issues.push({
        file: FROZEN_METADATA_PATH,
        line: 1,
        matched: 'files',
        message: 'Frozen metadata files object is missing. Fail closed.',
      });
    } else if (
      typeof frozenMetadata.fileCount === 'number' &&
      Object.keys(frozenMetadata.files).length !== frozenMetadata.fileCount
    ) {
      issues.push({
        file: FROZEN_METADATA_PATH,
        line: 1,
        matched: String(frozenMetadata.fileCount),
        message: `Frozen metadata fileCount mismatch (expected ${frozenMetadata.fileCount}, found ${Object.keys(frozenMetadata.files).length})`,
      });
    }
  }

  return frozenMetadata;
}

function verifyFrozenFixtureHash(issues, fileMeta, relFile, contextId) {
  const fixtureFilePath = path.join(FROZEN_FIXTURES_DIR, relFile);
  if (!fs.existsSync(fixtureFilePath)) {
    issues.push({
      file: 'scripts/lib/numis-visual-provenance-manifest.mjs',
      line: 1,
      matched: contextId,
      message: `Frozen source fixture '${fixtureFilePath}' for '${contextId}' does not exist.`,
    });
    return null;
  }

  const fixtureContent = fs.readFileSync(fixtureFilePath, 'utf8');
  const normalizedContent = fixtureContent.replace(/\r\n/g, '\n');
  const contentBuffer = Buffer.from(normalizedContent, 'utf8');

  const hash = crypto.createHash('sha256').update(contentBuffer).digest('hex');
  if (fileMeta.sha256 && hash !== fileMeta.sha256) {
    issues.push({
      file: 'scripts/lib/numis-visual-provenance-manifest.mjs',
      line: 1,
      matched: contextId,
      message: `Frozen source fixture '${relFile}' sha256 mismatch for '${contextId}' (expected ${fileMeta.sha256}, got ${hash}).`,
    });
  }

  const header = Buffer.from(`blob ${contentBuffer.length}\0`);
  const gitBlobSha = crypto.createHash('sha1').update(Buffer.concat([header, contentBuffer])).digest('hex');
  if (fileMeta.gitBlobSha && gitBlobSha !== fileMeta.gitBlobSha) {
    issues.push({
      file: 'scripts/lib/numis-visual-provenance-manifest.mjs',
      line: 1,
      matched: contextId,
      message: `Frozen source fixture '${relFile}' git blob SHA mismatch for '${contextId}' (expected ${fileMeta.gitBlobSha}, got ${gitBlobSha}).`,
    });
  }

  if (typeof fileMeta.bytes === 'number' && contentBuffer.length !== fileMeta.bytes) {
    issues.push({
      file: 'scripts/lib/numis-visual-provenance-manifest.mjs',
      line: 1,
      matched: contextId,
      message: `Frozen source fixture '${relFile}' byte count mismatch for '${contextId}' (expected ${fileMeta.bytes}, got ${contentBuffer.length}).`,
    });
  }

  return fixtureContent;
}

/**
 * Visual Recipe Guard
 *
 * Verifies that protected primitives, patterns, and domain components adhere strictly
 * to registered design provenance ('numis-reference' or 'yueora-native'),
 * verifies Numis source facts against checked-in frozen fixtures, and enforces
 * centralized registration + Design System Preview examples for native patterns.
 *
 * @param {Array<Object>} [recipes=YUEORA_AUTHORIZED_RECIPES] - Recipes to verify
 * @returns {Array<{ file: string, line: number, matched: string, message: string }>}
 */
export function verifyVisualRecipes(recipes = YUEORA_AUTHORIZED_RECIPES, options = {}) {
  const {
    contentOverrides = {},
    metadataOverride = null,
    previewContentOverride = null,
  } = options;
  const issues = [];
  const frozenMetadata = readFrozenMetadata(issues, metadataOverride);

  const previewPath = path.resolve('src/pages/DesignSystemPreview.jsx');
  const previewContent =
    previewContentOverride !== null
      ? previewContentOverride
      : fs.existsSync(previewPath)
        ? fs.readFileSync(previewPath, 'utf8')
        : '';

  for (const recipe of recipes) {
    // 1. Manifest structural validation & origin check
    if (!recipe.id || typeof recipe.id !== 'string') {
      issues.push({
        file: 'scripts/lib/numis-visual-provenance-manifest.mjs',
        line: 1,
        matched: recipe.id || 'unnamed-recipe',
        message: 'Visual recipe is missing a valid stable id.',
      });
      continue;
    }

    if (!VALID_ORIGINS.has(recipe.origin)) {
      issues.push({
        file: 'scripts/lib/numis-visual-provenance-manifest.mjs',
        line: 1,
        matched: recipe.id,
        message: `Recipe '${recipe.id}' must explicitly declare origin as 'numis-reference' or 'yueora-native' (got '${recipe.origin}').`,
      });
      continue;
    }

    if (!VALID_MAPPING_TYPES.has(recipe.mappingType)) {
      issues.push({
        file: 'scripts/lib/numis-visual-provenance-manifest.mjs',
        line: 1,
        matched: `${recipe.id}: ${recipe.mappingType}`,
        message: `Recipe '${recipe.id}' has invalid mappingType '${recipe.mappingType}'. Must be 'exact', 'semantic-alias', or 'structural-adaptation'.`,
      });
    }

    if (recipe.origin === 'numis-reference') {
      // 2. Frozen Numis source metadata verification
      if (
        !recipe.source ||
        recipe.source.repository !== NUMIS_REFERENCE_META.repository ||
        recipe.source.commit !== NUMIS_REFERENCE_META.commit ||
        !recipe.source.file ||
        typeof recipe.source.line !== 'number' ||
        recipe.source.line <= 0
      ) {
        issues.push({
          file: 'scripts/lib/numis-visual-provenance-manifest.mjs',
          line: 1,
          matched: recipe.id,
          message: `Recipe '${recipe.id}' has invalid or incomplete frozen Numis source metadata.`,
        });
      }

      // 2a. Interaction-state parity documentation completeness
      for (const k of REQUIRED_PARITY_KEYS) {
        if (!recipe.interactionParity?.[k] || typeof recipe.interactionParity[k] !== 'string') {
          issues.push({
            file: 'scripts/lib/numis-visual-provenance-manifest.mjs',
            line: 1,
            matched: recipe.id,
            message: `Numis-reference recipe '${recipe.id}' is missing required interactionParity.${k} specification.`,
          });
        }
      }

      // 2b. Frozen Numis snapshot content and hash verification (both sha256 and gitBlobSha)
      let fixtureContent = null;
      if (!frozenMetadata || !frozenMetadata.files) {
        issues.push({
          file: FROZEN_METADATA_PATH,
          line: 1,
          matched: recipe.id,
          message: `Frozen metadata oracle is missing or invalid for recipe '${recipe.id}'. Fail closed.`,
        });
      } else if (recipe.source?.file) {
        const fileMeta = frozenMetadata.files[recipe.source.file];
        if (!fileMeta) {
          issues.push({
            file: FROZEN_METADATA_PATH,
            line: 1,
            matched: recipe.source.file,
            message: `Frozen metadata entry for file '${recipe.source.file}' in recipe '${recipe.id}' is missing. Fail closed.`,
          });
        } else {
          if (!fileMeta.sha256 || typeof fileMeta.sha256 !== 'string') {
            issues.push({
              file: FROZEN_METADATA_PATH,
              line: 1,
              matched: recipe.source.file,
              message: `Frozen metadata sha256 field missing or invalid for file '${recipe.source.file}'. Fail closed.`,
            });
          }
          if (!fileMeta.gitBlobSha || typeof fileMeta.gitBlobSha !== 'string') {
            issues.push({
              file: FROZEN_METADATA_PATH,
              line: 1,
              matched: recipe.source.file,
              message: `Frozen metadata gitBlobSha field missing or invalid for file '${recipe.source.file}'. Fail closed.`,
            });
          }
          if (typeof fileMeta.bytes !== 'number') {
            issues.push({
              file: FROZEN_METADATA_PATH,
              line: 1,
              matched: recipe.source.file,
              message: `Frozen metadata bytes field missing or invalid for file '${recipe.source.file}'. Fail closed.`,
            });
          }

          fixtureContent = verifyFrozenFixtureHash(issues, fileMeta, recipe.source.file, recipe.id);
          if (fixtureContent !== null) {
            const lines = fixtureContent.split(/\r?\n/);
            const sourceLineText = lines[recipe.source.line - 1] || '';
            const exact = recipe.source.exactSnippet || '';
            const unquoted = exact.replace(/^["']|["'],?$/g, '').trim();
            if (!sourceLineText.includes(exact) && (!unquoted || !sourceLineText.includes(unquoted))) {
              issues.push({
                file: 'scripts/lib/numis-visual-provenance-manifest.mjs',
                line: 1,
                matched: recipe.id,
                message: `Frozen source snippet mismatch for recipe '${recipe.id}': line ${recipe.source.line} in '${recipe.source.file}' does not contain expected snippet: ${exact}`,
              });
            }
          }
        }
      }

      // 2c. Read-only Historical Reference Citation Integrity (No visual veto over Yueora)
      // Verifies that if runtimeNeutralization metadata is present for historical docs, its frozen proof matches;
      // Yueora owns its visual tokens/categories independently and is never blocked for omitting Numis categories.
      if (recipe.runtimeNeutralization) {
        const rn = recipe.runtimeNeutralization;
        const hasValidProof =
          Array.isArray(rn.neutralizedSourceClasses) &&
          rn.neutralizedSourceClasses.length > 0 &&
          rn.frozenDomWrapper === 'motion.div' &&
          typeof rn.frozenInlineStyleOverride === 'string' &&
          rn.frozenInlineStyleOverride.includes('transform: none') &&
          typeof fixtureContent === 'string' &&
          fixtureContent.includes('<motion.div') &&
          fixtureContent.includes('animate=');
        if (!hasValidProof) {
          issues.push({
            file: 'scripts/lib/numis-visual-provenance-manifest.mjs',
            line: 1,
            matched: recipe.id,
            message: `Recipe '${recipe.id}' claims runtimeNeutralization without valid frozen fixture <motion.div animate=...> proof. Fail closed.`,
          });
        }
      }
    } else if (recipe.origin === 'yueora-native') {
      // 2-native. Native recipe auditable sourceSearch (independent per recipe)
      const ss = recipe.sourceSearch;
      if (
        !ss ||
        ss.searchedRepository !== NUMIS_REFERENCE_META.repository ||
        ss.searchedCommit !== NUMIS_REFERENCE_META.commit ||
        !Array.isArray(ss.searchedDirectories) ||
        ss.searchedDirectories.length === 0 ||
        !Array.isArray(ss.searchedFiles) ||
        ss.searchedFiles.length < 2 ||
        !Array.isArray(ss.searchTerms) ||
        ss.searchTerms.length < 2 ||
        !Array.isArray(ss.candidateComponents) ||
        ss.candidateComponents.length === 0 ||
        !Array.isArray(ss.rejectedCandidates) ||
        ss.rejectedCandidates.length === 0 ||
        typeof ss.rejectionReasons !== 'string' ||
        ss.rejectionReasons.trim().length < 20 ||
        typeof ss.conclusion !== 'string' ||
        ss.conclusion.trim().length < 30
      ) {
        issues.push({
          file: 'scripts/lib/yueora-native-provenance.mjs',
          line: 1,
          matched: recipe.id,
          message: `Yueora-native recipe '${recipe.id}' has incomplete auditable sourceSearch (requires searchedDirectories, >=2 searchedFiles, >=2 searchTerms, candidateComponents, rejectedCandidates with reasons, rejectionReasons, and substantive conclusion).`,
        });
      } else if (frozenMetadata?.files) {
        const allCited = new Set([
          ...ss.searchedFiles,
          ...ss.candidateComponents.map((c) => c?.file).filter(Boolean),
          ...ss.rejectedCandidates.map((c) => c?.file).filter(Boolean),
        ]);
        for (const sf of allCited) {
          if (!frozenMetadata.files[sf]) {
            issues.push({
              file: 'scripts/lib/yueora-native-provenance.mjs',
              line: 1,
              matched: sf,
              message: `Yueora-native recipe '${recipe.id}' cites sourceSearch file '${sf}' missing from frozen Numis metadata. Fail closed.`,
            });
          } else {
            verifyFrozenFixtureHash(issues, frozenMetadata.files[sf], sf, `${recipe.id}:sourceSearch`);
          }
        }
        for (const rc of ss.rejectedCandidates) {
          if (!rc?.file || typeof rc.reason !== 'string' || rc.reason.trim().length < 15) {
            issues.push({
              file: 'scripts/lib/yueora-native-provenance.mjs',
              line: 1,
              matched: recipe.id,
              message: `Yueora-native recipe '${recipe.id}' rejectedCandidate '${rc?.file || 'unknown'}' lacks substantive rejection reason.`,
            });
          }
        }
      }

      if (!recipe.rationale || !recipe.intendedUsage) {
        issues.push({
          file: 'scripts/lib/yueora-native-provenance.mjs',
          line: 1,
          matched: recipe.id,
          message: `Yueora-native recipe '${recipe.id}' must document rationale and intendedUsage.`,
        });
      }

      // Machine-checkable 7-part structured specs validation
      for (const specKey of REQUIRED_NATIVE_SPEC_KEYS) {
        const specObj = recipe.specs?.[specKey];
        if (!specObj || typeof specObj !== 'object' || Array.isArray(specObj)) {
          issues.push({
            file: 'scripts/lib/yueora-native-provenance.mjs',
            line: 1,
            matched: recipe.id,
            message: `Yueora-native recipe '${recipe.id}' specs.${specKey} must be a machine-checkable structured object (not free text).`,
          });
          continue;
        }
        if (typeof specObj.applicable !== 'boolean') {
          issues.push({
            file: 'scripts/lib/yueora-native-provenance.mjs',
            line: 1,
            matched: recipe.id,
            message: `Yueora-native recipe '${recipe.id}' specs.${specKey}.applicable must be boolean.`,
          });
        } else if (specObj.applicable === false) {
          if (
            typeof specObj.reason !== 'string' ||
            specObj.reason.trim().length < 15 ||
            /^(no hover|standard behavior|n\/a)\.?$/i.test(specObj.reason.trim())
          ) {
            issues.push({
              file: 'scripts/lib/yueora-native-provenance.mjs',
              line: 1,
              matched: recipe.id,
              message: `Yueora-native recipe '${recipe.id}' specs.${specKey} marked applicable=false requires substantive explanation reason (>= 15 chars).`,
            });
          }
        }
        if (
          !Array.isArray(specObj.requiredClasses) ||
          !Array.isArray(specObj.allowedClasses) ||
          !Array.isArray(specObj.forbiddenClasses) ||
          typeof specObj.expectedComputedStyles !== 'object' ||
          typeof specObj.expectedAttributes !== 'object' ||
          !Array.isArray(specObj.behaviorAssertions) ||
          specObj.behaviorAssertions.length === 0
        ) {
          issues.push({
            file: 'scripts/lib/yueora-native-provenance.mjs',
            line: 1,
            matched: recipe.id,
            message: `Yueora-native recipe '${recipe.id}' specs.${specKey} is missing required machine-checkable arrays/objects.`,
          });
        }
        if (specKey === 'motion') {
          if (
            !Array.isArray(specObj.transitionProperties) ||
            typeof specObj.duration !== 'string' ||
            typeof specObj.easing !== 'string' ||
            typeof specObj.transform !== 'string' ||
            typeof specObj.reducedMotion !== 'string'
          ) {
            issues.push({
              file: 'scripts/lib/yueora-native-provenance.mjs',
              line: 1,
              matched: recipe.id,
              message: `Yueora-native recipe '${recipe.id}' specs.motion must specify transitionProperties, duration, easing, transform, and reducedMotion.`,
            });
          }
        }
        if (specKey === 'responsive') {
          const rc = specObj.responsiveConditions;
          if (
            !rc ||
            !Array.isArray(rc.breakpoints) ||
            rc.breakpoints.length === 0 ||
            !rc.layoutBehavior ||
            !rc.visibilityBehavior ||
            !rc.sizeConstraints
          ) {
            issues.push({
              file: 'scripts/lib/yueora-native-provenance.mjs',
              line: 1,
              matched: recipe.id,
              message: `Yueora-native recipe '${recipe.id}' specs.responsive.responsiveConditions must specify breakpoints, layoutBehavior, visibilityBehavior, and sizeConstraints.`,
            });
          }
        }
      }

      if (!Array.isArray(recipe.requiredVisualTokens) || !Array.isArray(recipe.allowedVisualTokens) || !Array.isArray(recipe.forbiddenVisualTokens)) {
        issues.push({
          file: 'scripts/lib/yueora-native-provenance.mjs',
          line: 1,
          matched: recipe.id,
          message: `Yueora-native recipe '${recipe.id}' must explicitly define requiredVisualTokens, allowedVisualTokens, and forbiddenVisualTokens.`,
        });
      }

      if (!recipe.previewAnchor || typeof recipe.previewAnchor !== 'string') {
        issues.push({
          file: 'scripts/lib/yueora-native-provenance.mjs',
          line: 1,
          matched: recipe.id,
          message: `Yueora-native recipe '${recipe.id}' must declare a previewAnchor in DesignSystemPreview.jsx.`,
        });
      } else if (
        !previewContent.includes(`data-qa="${recipe.previewAnchor}"`) &&
        !previewContent.includes(`data-qa='${recipe.previewAnchor}'`) &&
        !previewContent.includes(`id="${recipe.previewAnchor}"`)
      ) {
        issues.push({
          file: 'src/pages/DesignSystemPreview.jsx',
          line: 1,
          matched: recipe.previewAnchor,
          message: `Yueora-native recipe '${recipe.id}' declares previewAnchor '${recipe.previewAnchor}', which is missing from src/pages/DesignSystemPreview.jsx.`,
        });
      }
    }

    // 3. Allowed owners verification (Fail closed: every owner must exist)
    if (!Array.isArray(recipe.allowedOwners) || recipe.allowedOwners.length === 0) {
      issues.push({
        file: 'scripts/lib/numis-visual-provenance-manifest.mjs',
        line: 1,
        matched: recipe.id,
        message: `Recipe '${recipe.id}' has empty allowedOwners. Empty allowedOwners is strictly forbidden.`,
      });
      continue;
    }

    const aggregatedNativeVisualTokens = new Set();

    for (const ownerPath of recipe.allowedOwners) {
      const normPath = ownerPath.replace(/\\/g, '/');
      if (!fs.existsSync(normPath)) {
        issues.push({
          file: 'scripts/lib/numis-visual-provenance-manifest.mjs',
          line: 1,
          matched: normPath,
          message: `Recipe '${recipe.id}' specifies nonexistent owner file '${normPath}'. Speculative visual permissions are forbidden.`,
        });
        continue;
      }

      // 4. Owner source code recipe verification
      try {
        const ownerContent =
          contentOverrides[normPath] !== undefined
            ? contentOverrides[normPath]
            : fs.readFileSync(normPath, 'utf8');
        const unitDef = recipe.ownerUnits ? recipe.ownerUnits[normPath] : recipe.ownerUnit;

        if (unitDef?.type === 'native-component-module') {
          const inspect = extractNativeModuleVisualInspection(normPath, ownerContent, recipe);
          const exemptHexes = EXTERNAL_BRAND_EXCEPTIONS[normPath];
          const allowedSet = new Set(recipe.allowedVisualTokens || []);
          const forbiddenSet = new Set(recipe.forbiddenVisualTokens || []);

          for (const d of inspect.dynamicClassViolations) {
            issues.push({
              file: normPath,
              line: d.line,
              matched: d.detail,
              message: `Yueora-native owner '${normPath}' (${recipe.id}) contains unanalyzable dynamic className expression '${d.detail}'. Fail closed.`,
            });
          }
          for (const st of inspect.inlineStyleViolations) {
            issues.push({
              file: normPath,
              line: st.line,
              matched: st.prop,
              message: `Yueora-native owner '${normPath}' (${recipe.id}) uses unregistered inline style property '${st.prop}'. Register visual styling via tokens or explicit exception. Fail closed.`,
            });
          }
          for (const sp of inspect.spreadViolations) {
            issues.push({
              file: normPath,
              line: sp.line,
              matched: sp.name,
              message: `Yueora-native owner '${normPath}' (${recipe.id}) uses unregistered JSX spread attribute '{...${sp.name}}'. Fail closed.`,
            });
          }

          for (const tok of inspect.visualTokens) {
            aggregatedNativeVisualTokens.add(tok);
            if (!allowedSet.has(tok)) {
              issues.push({
                file: normPath,
                line: 1,
                matched: tok,
                message: `Yueora-native owner '${normPath}' (${recipe.id}) uses unregistered visual token '${tok}' outside central allowedVisualTokens.`,
              });
            }
            if (forbiddenSet.has(tok)) {
              issues.push({
                file: normPath,
                line: 1,
                matched: tok,
                message: `Yueora-native owner '${normPath}' (${recipe.id}) uses forbidden visual token '${tok}'.`,
              });
            }
          }

          for (const tok of inspect.allTokens) {
            const { base } = parseTailwindToken(tok);
            if (LEGACY_SHADCN_TOKENS.has(base)) {
              issues.push({
                file: normPath,
                line: 1,
                matched: tok,
                message: `Yueora-native owner '${normPath}' (${recipe.id}) uses retired legacy token '${tok}'.`,
              });
            }
            for (const pat of RETIRED_YUEORA_PATTERNS) {
              if (pat.test(tok) || pat.test(base)) {
                issues.push({
                  file: normPath,
                  line: 1,
                  matched: tok,
                  message: `Yueora-native owner '${normPath}' (${recipe.id}) uses retired Yueora pattern '${tok}'.`,
                });
              }
            }
            const hexMatch = tok.match(/#[0-9a-fA-F]{3,8}\b/);
            if (hexMatch && (!exemptHexes || !exemptHexes.has(hexMatch[0].toLowerCase()))) {
              issues.push({
                file: normPath,
                line: 1,
                matched: tok,
                message: `Yueora-native owner '${normPath}' (${recipe.id}) uses raw hex color '${tok}'. Use centralized semantic tokens.`,
              });
            }
          }
        } else {
          const unitTokens = extractRecipeUnitTokens(normPath, ownerContent, recipe);
          const exemptHexes = EXTERNAL_BRAND_EXCEPTIONS[normPath];

          for (const tok of unitTokens) {
            const { base } = parseTailwindToken(tok);
            // ring-ring remains in 3 Layer 2 UI primitives temporarily until C2 cleanup
            if (LEGACY_SHADCN_TOKENS.has(base) && base !== 'ring-ring') {
              issues.push({
                file: normPath,
                line: 1,
                matched: tok,
                message: `Owner '${normPath}' (${recipe.id}) uses retired legacy token '${tok}'.`,
              });
            }
            for (const pat of RETIRED_YUEORA_PATTERNS) {
              if (pat.test(tok) || pat.test(base)) {
                issues.push({
                  file: normPath,
                  line: 1,
                  matched: tok,
                  message: `Owner '${normPath}' (${recipe.id}) uses retired Yueora pattern '${tok}'.`,
                });
              }
            }
            const hexMatch = tok.match(/#[0-9a-fA-F]{3,8}\b/);
            if (hexMatch && (!exemptHexes || !exemptHexes.has(hexMatch[0].toLowerCase()))) {
              issues.push({
                file: normPath,
                line: 1,
                matched: tok,
                message: `Owner '${normPath}' (${recipe.id}) uses raw hex color '${tok}'. Use semantic tokens.`,
              });
            }
            // Architecture invariant: prevent vertical hover-lift card jump on interactive cards/panels
            if (
              (recipe.id === 'itemcard-interactive-card' || recipe.id === 'practice-stat-card-hover' || recipe.id === 'statcard-interactive-panel') &&
              /^hover:-?translate-y-/.test(tok)
            ) {
              issues.push({
                file: normPath,
                line: 1,
                matched: tok,
                message: `Card/Surface '${normPath}' (${recipe.id}) forbids vertical hover translation '${tok}' to keep hover layout stable.`,
              });
            }
          }
        }
      } catch (err) {
        issues.push({
          file: normPath,
          line: 1,
          matched: recipe.id,
          message: `Failed to verify owner file '${normPath}': ${err.message}`,
        });
      }
    }

    if (recipe.origin === 'yueora-native' && Array.isArray(recipe.requiredVisualTokens)) {
      const missingReq = recipe.requiredVisualTokens.filter((t) => !aggregatedNativeVisualTokens.has(t));
      if (missingReq.length > 0) {
        issues.push({
          file: recipe.allowedOwners[0] || 'scripts/lib/yueora-native-provenance.mjs',
          line: 1,
          matched: missingReq.join(' '),
          message: `Yueora-native recipe '${recipe.id}' owners are missing required visual token(s): ${missingReq.join(', ')}.`,
        });
      }
    }
  }

  // Enforce non-duplicated sourceSearch evidence across distinct native recipes
  const nativeRecipesChecked = recipes.filter((r) => r.origin === 'yueora-native' && r.sourceSearch);
  if (nativeRecipesChecked.length > 1) {
    const seenConclusions = new Map();
    const seenSignatures = new Map();
    for (const r of nativeRecipesChecked) {
      const cKey = String(r.sourceSearch.conclusion || '').trim();
      const sKey = `${JSON.stringify(r.sourceSearch.searchedFiles || [])}::${JSON.stringify(r.sourceSearch.searchTerms || [])}`;
      if (seenConclusions.has(cKey)) {
        issues.push({
          file: 'scripts/lib/yueora-native-provenance.mjs',
          line: 1,
          matched: r.id,
          message: `Yueora-native recipe '${r.id}' reuses identical sourceSearch.conclusion as '${seenConclusions.get(cKey)}'. Each native recipe must maintain independent search evidence.`,
        });
      } else {
        seenConclusions.set(cKey, r.id);
      }
      if (seenSignatures.has(sKey)) {
        issues.push({
          file: 'scripts/lib/yueora-native-provenance.mjs',
          line: 1,
          matched: r.id,
          message: `Yueora-native recipe '${r.id}' copies identical (searchedFiles + searchTerms) as '${seenSignatures.get(sKey)}'. Each native recipe requires independent search evidence.`,
        });
      } else {
        seenSignatures.set(sKey, r.id);
      }
    }
  }

  return issues;
}

/**
 * Computes exact 8-metric Component Design Provenance Classification & Verification report.
 */
export function getComponentProvenanceReport(options = {}) {
  const {
    provenanceIndex = COMPONENT_PROVENANCE_INDEX,
    nonVisualAllowlist = NON_VISUAL_UTILITY_COMPONENTS,
    recipes = YUEORA_AUTHORIZED_RECIPES,
    contentOverrides = {},
    extraFiles = [],
    metadataOverride = null,
    previewContentOverride = null,
  } = options;
  const issues = [];
  const frozenMetadata = readFrozenMetadata(issues, metadataOverride);

  let jsconfigExclude = new Set();
  const jsconfigPath = path.resolve('jsconfig.json');
  if (fs.existsSync(jsconfigPath)) {
    try {
      const cfg = JSON.parse(fs.readFileSync(jsconfigPath, 'utf8'));
      jsconfigExclude = new Set((cfg.exclude || []).map((p) => p.replace(/\\/g, '/')));
    } catch {}
  }

  const recipeMap = new Map(recipes.map((r) => [r.id, r]));
  const nonVisualSet = new Set(nonVisualAllowlist.map((p) => p.replace(/\\/g, '/')));

  const discoveredFiles = new Set();
  const compsRoot = path.resolve('src/components');
  function walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile() && /\.(jsx?|tsx?)$/.test(entry.name)) {
        const rel = path.relative(process.cwd(), full).replace(/\\/g, '/');
        if (!jsconfigExclude.has(rel)) discoveredFiles.add(rel);
      }
    }
  }
  if (fs.existsSync(compsRoot)) walk(compsRoot);
  for (const ef of extraFiles) discoveredFiles.add(ef.replace(/\\/g, '/'));

  let classifiedComponentFiles = 0;
  let numisReferenceVisualOwners = 0;
  let yueoraNativeVisualOwners = 0;
  let nonVisualUtilities = 0;
  let unmappedVisualComponents = 0;
  const unverifiedComponentSet = new Set();

  for (const relPath of [...discoveredFiles].sort()) {
    const inNonVisual = nonVisualSet.has(relPath);
    const entry = provenanceIndex[relPath];

    if (inNonVisual && entry) {
      issues.push({
        file: relPath,
        line: 1,
        matched: 'dual-classification',
        message: `Component '${relPath}' cannot appear in both NON_VISUAL_UTILITY_COMPONENTS and COMPONENT_PROVENANCE_INDEX.`,
      });
      unverifiedComponentSet.add(relPath);
      continue;
    }

    if (inNonVisual) {
      const content = contentOverrides[relPath] !== undefined ? contentOverrides[relPath] : fs.readFileSync(relPath, 'utf8');
      let hasStyling = false;
      try {
        const ast = parser.parse(content, { sourceType: 'module', plugins: ['jsx'] });
        traverse(ast, {
          JSXAttribute(p) {
            const attrName = p.node.name?.name;
            if (attrName === 'className' || attrName === 'style') {
              hasStyling = true;
              issues.push({
                file: relPath,
                line: p.node.loc?.start?.line || 1,
                matched: attrName,
                message: `File '${relPath}' is listed in NON_VISUAL_UTILITY_COMPONENTS but defines JSX '${attrName}'. Register it under 'numis-reference' or 'yueora-native'.`,
              });
            }
          },
          CallExpression(p) {
            if (p.node.callee?.name === 'cva') {
              hasStyling = true;
              issues.push({
                file: relPath,
                line: p.node.loc?.start?.line || 1,
                matched: 'cva',
                message: `File '${relPath}' is listed in NON_VISUAL_UTILITY_COMPONENTS but defines cva() visual variants.`,
              });
            }
          },
        });
      } catch (err) {
        hasStyling = true;
        issues.push({ file: relPath, line: 1, matched: 'parse-error', message: `AST check failed on '${relPath}': ${err.message}` });
      }
      if (!hasStyling) {
        classifiedComponentFiles++;
        nonVisualUtilities++;
      } else {
        unverifiedComponentSet.add(relPath);
      }
      continue;
    }

    if (!entry) {
      unmappedVisualComponents++;
      unverifiedComponentSet.add(relPath);
      issues.push({
        file: relPath,
        line: 1,
        matched: 'unregistered-component',
        message: `Component '${relPath}' has no registered design provenance in COMPONENT_PROVENANCE_INDEX (must be 'numis-reference' or formally registered 'yueora-native').`,
      });
      continue;
    }

    if (!VALID_ORIGINS.has(entry.origin)) {
      unmappedVisualComponents++;
      unverifiedComponentSet.add(relPath);
      issues.push({
        file: relPath,
        line: 1,
        matched: String(entry.origin),
        message: `Component '${relPath}' has invalid design provenance origin '${entry.origin}'.`,
      });
      continue;
    }

    if (!Array.isArray(entry.recipeIds) || entry.recipeIds.length === 0) {
      unmappedVisualComponents++;
      unverifiedComponentSet.add(relPath);
      issues.push({
        file: relPath,
        line: 1,
        matched: 'empty-recipeIds',
        message: `Visual component '${relPath}' has empty recipeIds. Every visual component must link >= 1 valid central recipe (empty recipeIds forbidden).`,
      });
      continue;
    }

    let compHealthy = true;
    const ownerRoles = new Set();

    if (entry.origin === 'numis-reference') {
      if (!entry.frozenNumisFile) {
        compHealthy = false;
        issues.push({
          file: relPath,
          line: 1,
          matched: 'missing-frozenNumisFile',
          message: `Numis-reference component '${relPath}' must cite frozenNumisFile.`,
        });
      } else if (frozenMetadata?.files) {
        const fMeta = frozenMetadata.files[entry.frozenNumisFile];
        if (!fMeta) {
          compHealthy = false;
          issues.push({
            file: FROZEN_METADATA_PATH,
            line: 1,
            matched: entry.frozenNumisFile,
            message: `Numis-reference component '${relPath}' cites frozen file '${entry.frozenNumisFile}' which is missing from frozen metadata.`,
          });
        } else {
          const prevCount = issues.length;
          verifyFrozenFixtureHash(issues, fMeta, entry.frozenNumisFile, relPath);
          if (issues.length > prevCount) compHealthy = false;
        }
      }
    }

    for (const rid of entry.recipeIds) {
      const r = recipeMap.get(rid);
      if (!r || r.origin !== entry.origin) {
        compHealthy = false;
        issues.push({
          file: relPath,
          line: 1,
          matched: rid,
          message: `Component '${relPath}' (${entry.origin}) links to missing or wrong-origin recipe '${rid}'.`,
        });
      } else if (!Array.isArray(r.allowedOwners) || !r.allowedOwners.includes(relPath)) {
        compHealthy = false;
        issues.push({
          file: relPath,
          line: 1,
          matched: rid,
          message: `Bidirectional integrity failure: recipe '${rid}' does not authorize owner '${relPath}'.`,
        });
      } else if (entry.origin === 'yueora-native') {
        ownerRoles.add(rid);
      }
    }

    // Forbid unauthorized multiple visual ownership across separate native recipes on one component
    if (entry.origin === 'yueora-native' && ownerRoles.size > 1) {
      compHealthy = false;
      issues.push({
        file: relPath,
        line: 1,
        matched: [...ownerRoles].join(', '),
        message: `Component '${relPath}' claims multiple yueora-native visual recipes (${[...ownerRoles].join(', ')}). One visual component must belong to one central recipe.`,
      });
    }

    if (compHealthy) {
      classifiedComponentFiles++;
      if (entry.origin === 'numis-reference') numisReferenceVisualOwners++;
      else yueoraNativeVisualOwners++;
    } else {
      unverifiedComponentSet.add(relPath);
    }
  }

  // Reverse check: every recipe allowedOwner exists in provenanceIndex with reverse link,
  // and zero orphan recipes (unless intentionally scoped check omits preview).
  let verifiedVisualRecipeMappings = 0;
  for (const r of recipes) {
    if (!Array.isArray(r.allowedOwners) || r.allowedOwners.length === 0) {
      issues.push({
        file: 'scripts/lib/numis-visual-provenance-manifest.mjs',
        line: 1,
        matched: r.id,
        message: `Orphan visual recipe '${r.id}' has no allowedOwners.`,
      });
      continue;
    }
    for (const owner of r.allowedOwners) {
      const normOwner = owner.replace(/\\/g, '/');
      const idxEntry = provenanceIndex[normOwner];
      if (!idxEntry || idxEntry.origin !== r.origin || !(idxEntry.recipeIds || []).includes(r.id)) {
        unverifiedComponentSet.add(normOwner);
        issues.push({
          file: normOwner,
          line: 1,
          matched: r.id,
          message: `Bidirectional integrity failure: recipe '${r.id}' references owner '${normOwner}' which does not link back to '${r.id}' with matching origin in COMPONENT_PROVENANCE_INDEX.`,
        });
      } else {
        verifiedVisualRecipeMappings++;
      }
    }
  }

  // Also ensure active recipe checks pass when previewContentOverride isn't skipped
  if (previewContentOverride !== undefined && previewContentOverride !== null) {
    // caller handles verifyVisualRecipes separately if desired
  }

  return {
    issues,
    stats: {
      totalComponentFiles: discoveredFiles.size,
      classifiedComponentFiles,
      numisReferenceVisualOwners,
      yueoraNativeVisualOwners,
      nonVisualUtilities,
      verifiedVisualRecipeMappings,
      unmappedVisualComponents,
      unverifiedComponents: unverifiedComponentSet.size,
    },
  };
}

/**
 * Verifies 100% component design provenance classification across src/components/**.
 */
export function verifyComponentProvenanceCoverage(options = {}) {
  return getComponentProvenanceReport(options).issues;
}

export default verifyVisualRecipes;
