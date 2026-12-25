import React from 'react';
import ReactDOM from 'react-dom';
import { createRoot } from 'react-dom/client';

if (typeof window !== 'undefined') {
    window.React = React;
    window.ReactDOM = Object.assign({}, ReactDOM, { createRoot });
}
