## DODENA Shopping Connector v0.3.0

### Added
- dm product grid and user-confirmed individual pack quantities.
- Modular dm job management, validation and native request handling.
- Movable and collapsible left-hand confirmation panel.
- Personalized cart response verification.

### Fixed
- Decode Request, ArrayBuffer, typed array and Blob bodies.
- Share replay protection across both shop routes for the current background session.
- Handle response processing failures without automatic retries.
- Remove standalone diagnostic popup and its message route.
- Retain the existing Kaufland cart module, icon and Gecko ID.

### Quality Assurance
- 34 local Node tests passed.
- JavaScript syntax and package integrity checked.
- Kaufland cart module and icon compared byte-for-byte against v0.2.0.

### Compatibility and Limitations
- Firefox 140 or newer. Mozilla signing and live browser regression remain pending.
- dm requires a compatible Home Inventory update (planned v0.1.15).
- No automatic checkout, retry, or credential export.
- Internal shop APIs may change; active XHR is unsupported.
- Replay protection is in memory only.
- Page-world messages are not a trusted security boundary; manually verify cart contents.
- A prior dm diagnostic encountered HTTP 403; its root cause remains unconfirmed.
