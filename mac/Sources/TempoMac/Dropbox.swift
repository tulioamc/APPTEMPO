#if os(macOS)
import AppKit
import CryptoKit
import Security

/// Dropbox ligado pelo Tulio (22/12): no Dropbox em ~/… Dropbox, o arquivo "somente online" não baixa quando um programa lê, e nenhum
/// app consegue devolvê-lo para "somente online". Aqui o Tempo fala direto com a nuvem: baixa uma cópia temporária, ajusta e envia
/// de volta por cima, só se ninguém mexeu nela. O arquivo no Mac continua "somente online" o tempo todo.
/// Autorização por PKCE (sem segredo no app). O acesso fica nas Chaves do Mac e pode ser desligado no Tempo ou no site do Dropbox.
enum Dropbox {
    private static let app = "t5alhf8yan1ycai"
    private static let servico = "com.tulio.tempomac.dropbox"
    private static let trava = NSRecursiveLock()
    private static var acesso = "", venceEm = Date.distantPast, guardado: String?, raizNaNuvem = "", motivo = "", ultimaFalha = ""

    // MARK: - Ligar

    /// Abre o Dropbox no navegador. Ele mostra um código, que o Tulio cola no Tempo.
    static func autorizar() {
        // o mesmo par vale por 30 min: clicar de novo em Conectar, ou o app reabrir, não invalida um código já mostrado
        if verificador.isEmpty {
            var b = [UInt8](repeating: 0, count: 48); _ = SecRandomCopyBytes(kSecRandomDefault, b.count, &b)
            UserDefaults.standard.set([url64(Data(b)), String(Date().timeIntervalSince1970)], forKey: "dropboxPar")
        }
        trava.lock(); motivo = ""; trava.unlock()
        // as permissões vêm do app no Dropbox (só Individual Scopes).
        var c = URLComponents(string: "https://www.dropbox.com/oauth2/authorize")!
        c.queryItems = [("client_id", app), ("response_type", "code"), ("token_access_type", "offline"), ("code_challenge_method", "S256"),
                        ("code_challenge", url64(Data(SHA256.hash(data: Data(verificador.utf8)))))].map { URLQueryItem(name: $0.0, value: $0.1) }
        NSWorkspace.shared.open(c.url!)
    }
    private static var verificador: String {
        let v = UserDefaults.standard.stringArray(forKey: "dropboxPar") ?? []
        return v.count == 2 && Date().timeIntervalSince1970 - (Double(v[1]) ?? 0) < 1800 ? v[0] : ""
    }
    /// Troca o código pelo acesso. Devolve o estado para o painel.
    static func ligar(codigo: String) -> [String: Any] {
        guard !verificador.isEmpty else { return ["ligado": false, "erro": "Clique em Conectar de novo para gerar outro código."] }
        guard let j = formulario(["grant_type": "authorization_code", "code": codigo.filter { !$0.isWhitespace }, "client_id": app, "code_verifier": verificador]),
              let r = j["refresh_token"] as? String else { UserDefaults.standard.removeObject(forKey: "dropboxPar"); return ["ligado": false, "erro": "O código não passou. Clique em Conectar e tente com um novo. " + explicar()] }
        guard guardar(r) else { return ["ligado": false, "erro": "Não consegui guardar o acesso nas Chaves do Mac."] }
        trava.lock(); guardado = r; acesso = ""; raizNaNuvem = ""; trava.unlock()
        UserDefaults.standard.removeObject(forKey: "dropboxPar")
        return estado()
    }
    static func desligar() {
        if let t = token() { _ = pedir("https://api.dropboxapi.com/2/auth/token/revoke", t, corpo: Data("null".utf8), raiz: false) }
        SecItemDelete(chaves() as CFDictionary)
        trava.lock(); guardado = nil; acesso = ""; raizNaNuvem = ""; trava.unlock()
        UserDefaults.standard.removeObject(forKey: "dropboxLigado"); instalar()
    }
    static func estado() -> [String: Any] {
        guard UserDefaults.standard.bool(forKey: "dropboxLigado") else { return ["ligado": false] }
        guard let c = conta() else { return ["ligado": true, "erro": explicar()] }
        instalar()
        trava.lock(); let f = ultimaFalha; trava.unlock()
        return ["ligado": true, "nome": c.nome, "pasta": pastaNoMac() ?? "", "falha": f]
    }
    /// O que o Dropbox respondeu de errado na última conversa, em português quando dá.
    private static func explicar() -> String {
        trava.lock(); let m = motivo; trava.unlock()
        if m.contains("account_info.read") { return "Falta uma permissão no app do Dropbox: em Permissions, marque account_info.read, clique em Submit e conecte de novo." }
        if m.contains("Dropbox Business team") { return "O acesso saiu para a equipe inteira. No app do Dropbox, em Permissions, desmarque tudo em Team Scopes e clique em Submit. Depois desconecte e conecte de novo aqui." }
        if m.contains("missing_scope") || m.contains("required scope") { return "Falta uma permissão no app do Dropbox. " + m }
        return m.isEmpty ? "O Dropbox não respondeu. Se continuar, conecte de novo." : "O Dropbox recusou: " + m
    }
    /// Liga ou desliga o caminho pela nuvem no resto do app.
    static func instalar() {
        guard UserDefaults.standard.bool(forKey: "dropboxLigado") else { Nuvem.remoto = nil; return }
        Nuvem.remoto = Nuvem.Remoto(tamanho: tamanho, baixar: baixar, guardar: copiar, enviar: enviar)
    }

    // MARK: - Arquivos

    private static func tamanho(_ path: String) -> Int? {
        guard let p = naNuvem(path) else { return nil }
        return (chamar("files/get_metadata", ["path": p])?["size"] as? NSNumber)?.intValue
    }
    /// Baixa para um arquivo temporário e confere o conteúdo. Devolve a versão (rev) que baixou.
    private static func baixar(_ path: String, _ para: String) -> String? {
        guard let p = naNuvem(path), let t = token(), let arg = json(["path": p]) else { return nil }
        var q = URLRequest(url: URL(string: "https://content.dropboxapi.com/2/files/download")!); q.httpMethod = "POST"
        q.setValue("Bearer " + t, forHTTPHeaderField: "Authorization"); q.setValue(arg, forHTTPHeaderField: "Dropbox-API-Arg"); porRaiz(&q)
        q.timeoutInterval = 120
        var rev: String?
        let fim = DispatchSemaphore(value: 0)
        var falha = ""
        let tarefa = URLSession.shared.downloadTask(with: q) { u, r, e in
            defer { fim.signal() }
            let c = (r as? HTTPURLResponse)?.statusCode ?? 0
            falha = c == 200 ? "o conteúdo baixado não conferiu" : "\(c) " + (e?.localizedDescription ?? String(u.flatMap { try? String(contentsOf: $0, encoding: .utf8) }?.prefix(300) ?? ""))
            guard let u = u, let h = r as? HTTPURLResponse, h.statusCode == 200, let x = h.value(forHTTPHeaderField: "Dropbox-API-Result"),
                  let j = (try? JSONSerialization.jsonObject(with: Data(x.utf8))) as? [String: Any], let hash = j["content_hash"] as? String, digital(u.path) == hash,
                  (try? FileManager.default.moveItem(at: u, to: URL(fileURLWithPath: para))) != nil else { return }
            rev = j["rev"] as? String
        }
        tarefa.resume()
        if fim.wait(timeout: .now() + 1800) != .success { tarefa.cancel(); falha = "sem resposta" }
        if rev == nil { NSLog("Tempo: Dropbox não baixou: %@", falha); trava.lock(); ultimaFalha = falha; trava.unlock() }
        return rev
    }
    /// Cópia dentro da nuvem, sem baixar. Nunca escreve por cima.
    private static func copiar(_ de: String, _ para: String) -> Bool {
        guard let a = naNuvem(de), let b = naNuvem(para) else { return false }
        return chamar("files/copy_v2", ["from_path": a, "to_path": b, "autorename": false]) != nil
    }
    /// Envia por cima só se a versão na nuvem ainda for a que foi baixada. Confere o conteúdo que chegou.
    private static func enviar(_ local: String, _ path: String, _ rev: String) -> Bool {
        guard let p = naNuvem(path), let f = FileHandle(forReadingAtPath: local), let certo = digital(local) else { return false }
        defer { try? f.close() }
        let destino: [String: Any] = ["path": p, "mode": [".tag": "update", "update": rev], "autorename": false, "mute": true, "strict_conflict": true]
        var sessao: String?, foi = 0
        while true {
            guard let d = try? f.read(upToCount: 64 << 20) ?? Data() else { return false }
            let ultimo = d.count < 64 << 20
            let r: [String: Any]?
            if sessao == nil, ultimo { r = conteudo("files/upload", destino, d) }
            else if let s = sessao {
                let c: [String: Any] = ["session_id": s, "offset": foi]
                r = ultimo ? conteudo("files/upload_session/finish", ["cursor": c, "commit": destino], d) : conteudo("files/upload_session/append_v2", ["cursor": c], d)
            } else { r = conteudo("files/upload_session/start", [:], d); sessao = r?["session_id"] as? String; if sessao == nil { return false } }
            guard let ok = r else { return false }
            foi += d.count
            if ultimo { return ok["content_hash"] as? String == certo }
        }
    }

    /// Pasta do Dropbox neste Mac (o próprio Dropbox grava em ~/.dropbox/info.json).
    private static func pastaNoMac() -> String? {
        guard let d = FileManager.default.contents(atPath: NSHomeDirectory() + "/.dropbox/info.json"), let j = (try? JSONSerialization.jsonObject(with: d)) as? [String: [String: Any]] else { return nil }
        guard let c = j["business"] ?? j["personal"], let p = c["path"] as? String else { return nil }
        // conta de equipe: "path" é a pasta da pessoa (~/BAQUER Dropbox/Tulio Couceiro) e a nuvem conta a partir da pasta da equipe, uma acima
        if let r = c["root_path"] as? String { return r }
        let acima = (p as NSString).deletingLastPathComponent
        return j["business"] != nil && acima != NSHomeDirectory() && acima.hasPrefix(NSHomeDirectory() + "/") ? acima : p
    }
    private static func naNuvem(_ path: String) -> String? {
        guard let b = pastaNoMac() else { return nil }
        let p = path.precomposedStringWithCanonicalMapping, r = b.precomposedStringWithCanonicalMapping
        return p.hasPrefix(r + "/") ? String(p.dropFirst(r.count)) : nil
    }
    /// Impressão digital do jeito do Dropbox: SHA-256 dos SHA-256 de cada 4 MB.
    private static func digital(_ p: String) -> String? {
        guard let f = FileHandle(forReadingAtPath: p) else { return nil }
        defer { try? f.close() }
        var t = SHA256()
        while true {
            var fim = false, ok = true
            autoreleasepool {
                do { if let d = try f.read(upToCount: 4 << 20), !d.isEmpty { t.update(data: Data(SHA256.hash(data: d))) } else { fim = true } } catch { ok = false }
            }
            if !ok { return nil }
            if fim { return t.finalize().map { String(format: "%02x", $0) }.joined() }
        }
    }

    // MARK: - Conversa com o Dropbox

    private static func conta() -> (nome: String, raiz: String)? {
        guard let t = token(), let j = pedir("https://api.dropboxapi.com/2/users/get_current_account", t, corpo: Data("null".utf8), raiz: false),
              let r = (j["root_info"] as? [String: Any])?["root_namespace_id"] as? String else { return nil }
        trava.lock(); raizNaNuvem = r; trava.unlock()
        let time = (j["team"] as? [String: Any])?["name"] as? String
        return (time ?? (j["name"] as? [String: Any])?["display_name"] as? String ?? "Dropbox", r)
    }
    /// Conta de equipe: os caminhos contam a partir da pasta da equipe, igual à pasta no Mac.
    private static func porRaiz(_ q: inout URLRequest) {
        trava.lock(); let r = raizNaNuvem; trava.unlock()
        if let v = json([".tag": "root", "root": r.isEmpty ? conta()?.raiz ?? "" : r]) { q.setValue(v, forHTTPHeaderField: "Dropbox-API-Path-Root") }
    }
    private static func chamar(_ f: String, _ d: [String: Any]) -> [String: Any]? {
        guard let t = token(), let c = try? JSONSerialization.data(withJSONObject: d) else { return nil }
        return pedir("https://api.dropboxapi.com/2/" + f, t, corpo: c)
    }
    private static func conteudo(_ f: String, _ d: [String: Any], _ corpo: Data) -> [String: Any]? {
        guard let t = token(), let a = json(d) else { return nil }
        return pedir("https://content.dropboxapi.com/2/" + f, t, corpo: corpo, tipo: "application/octet-stream", arg: a, tempo: 900)
    }
    private static func pedir(_ u: String, _ t: String?, corpo: Data, tipo: String = "application/json", arg: String? = nil, raiz: Bool = true, tempo: TimeInterval = 60) -> [String: Any]? {
        var q = URLRequest(url: URL(string: u)!); q.httpMethod = "POST"; q.timeoutInterval = tempo
        if let t = t { q.setValue("Bearer " + t, forHTTPHeaderField: "Authorization") }
        q.setValue(tipo, forHTTPHeaderField: "Content-Type")
        if let a = arg { q.setValue(a, forHTTPHeaderField: "Dropbox-API-Arg") }
        if raiz { porRaiz(&q) }
        var s: [String: Any]?, falha = ""
        let fim = DispatchSemaphore(value: 0)
        let tarefa = URLSession.shared.uploadTask(with: q, from: corpo) { d, r, e in
            let codigo = (r as? HTTPURLResponse)?.statusCode ?? 0
            if codigo != 200 { falha = "\(codigo) " + (e?.localizedDescription ?? String(String(decoding: d ?? Data(), as: UTF8.self).prefix(300))) }
            if codigo == 200 { s = d.flatMap { (try? JSONSerialization.jsonObject(with: $0)) as? [String: Any] } ?? [:] }
            fim.signal()
        }
        tarefa.resume()
        if fim.wait(timeout: .now() + tempo + 30) != .success { tarefa.cancel(); falha = "sem resposta" }
        if !falha.isEmpty { trava.lock(); motivo = falha; trava.unlock(); return nil }   // nunca dentro da resposta: quem espera pode estar com a trava
        return s
    }
    private static func formulario(_ d: [String: String]) -> [String: Any]? {
        let livre = CharacterSet.alphanumerics.intersection(CharacterSet(charactersIn: Unicode.Scalar(0)..<Unicode.Scalar(128))).union(CharacterSet(charactersIn: "-._~"))
        let c = d.map { $0.key + "=" + ($0.value.addingPercentEncoding(withAllowedCharacters: livre) ?? "") }.joined(separator: "&")
        return pedir("https://api.dropboxapi.com/oauth2/token", nil, corpo: Data(c.utf8), tipo: "application/x-www-form-urlencoded", raiz: false)
    }
    /// Acesso curto (4 h), renovado com o que está guardado nas Chaves.
    private static func token() -> String? {
        trava.lock(); defer { trava.unlock() }
        if !acesso.isEmpty, venceEm > Date() { return acesso }
        if guardado == nil { guardado = lerChave() }
        guard let g = guardado, let j = formulario(["grant_type": "refresh_token", "refresh_token": g, "client_id": app]), let a = j["access_token"] as? String else { return nil }
        acesso = a; venceEm = Date().addingTimeInterval(((j["expires_in"] as? NSNumber)?.doubleValue ?? 3600) - 300)
        return a
    }

    private static func chaves() -> [CFString: Any] { [kSecClass: kSecClassGenericPassword, kSecAttrService: servico, kSecAttrAccount: "acesso"] }
    private static func guardar(_ t: String) -> Bool {
        SecItemDelete(chaves() as CFDictionary)
        guard SecItemAdd(chaves().merging([kSecValueData: Data(t.utf8)]) { a, _ in a } as CFDictionary, nil) == errSecSuccess else { return false }
        UserDefaults.standard.set(true, forKey: "dropboxLigado")
        return true
    }
    private static func lerChave() -> String? {
        var r: CFTypeRef?
        guard SecItemCopyMatching(chaves().merging([kSecReturnData: true]) { a, _ in a } as CFDictionary, &r) == errSecSuccess, let d = r as? Data else { return nil }
        return String(data: d, encoding: .utf8)
    }

    /// O cabeçalho só aceita ASCII: acento vira \uXXXX.
    private static func json(_ d: [String: Any]) -> String? {
        guard let x = try? JSONSerialization.data(withJSONObject: d), let s = String(data: x, encoding: .utf8) else { return nil }
        return s.utf16.map { $0 < 127 ? String(UnicodeScalar(UInt8($0))) : String(format: "\\u%04x", $0) }.joined()
    }
    private static func url64(_ d: Data) -> String { d.base64EncodedString().replacingOccurrences(of: "+", with: "-").replacingOccurrences(of: "/", with: "_").replacingOccurrences(of: "=", with: "") }
}
#endif
