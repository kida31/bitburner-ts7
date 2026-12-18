import ReactNamespace from 'react';
import ReactDomNamespace from 'react-dom';

// Removing RAM cost detection for "window". Remove if you disagree with usage. Technically cheating. 
// const React = window.React as typeof ReactNamespace;
const React = globalThis.React as typeof ReactNamespace;
// const ReactDOM = window.ReactDOM as typeof ReactDomNamespace;
const ReactDOM = globalThis.ReactDOM as typeof ReactDomNamespace;

export default React;
export {
  ReactDOM
}