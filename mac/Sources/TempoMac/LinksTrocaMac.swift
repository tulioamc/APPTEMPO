import AppKit

/// Abre o programa da Adobe escondido, roda o script e fecha. Só encosta em programa que estava fechado: o que o Tulio abriu é dele.
final class LinksTrocaMac {
    private static let ids: [LinksTroca.Programa: [String]] = [
        .photoshop: ["com.adobe.Photoshop"],
        .illustrator: ["com.adobe.illustrator", "com.adobe.illustratorBeta"],
        .after: ["com.adobe.AfterEffects.application", "com.adobe.AfterEffects", "com.adobe.AfterEffectsBeta.application"],
    ]
    /// Os que abrimos. O número do processo fica guardado: se o Tempo reiniciar no meio, ele reconhece e fecha o que sobrou.
    private var meus: [LinksTroca.Programa: NSRunningApplication] = [:] {
        didSet { UserDefaults.standard.set(Dictionary(uniqueKeysWithValues: meus.map { ($0.key.rawValue, ["pid": Double($0.value.processIdentifier), "em": $0.value.launchDate?.timeIntervalSince1970 ?? 0]) }), forKey: "linksProgramas") }
    }
    private let limite: TimeInterval = 900
    private var acordado: NSObjectProtocol?

    /// Tudo roda fora da tela principal. O Mac não dorme enquanto isso (a tela pode apagar).
    init() {
        for (k, v) in UserDefaults.standard.dictionary(forKey: "linksProgramas") as? [String: [String: Double]] ?? [:] {
            guard let p = LinksTroca.Programa(rawValue: k), let pid = v["pid"], let a = NSRunningApplication(processIdentifier: pid_t(pid)), Self.ids[p]?.contains(a.bundleIdentifier ?? "") == true,
                  abs((a.launchDate?.timeIntervalSince1970 ?? 0) - (v["em"] ?? -1)) < 2 else { continue }
            meus[p] = a
        }
        acordado = ProcessInfo.processInfo.beginActivity(options: [.userInitiated, .idleSystemSleepDisabled], reason: "Trocando links dos arquivos de criação")
    }

    func troca() -> LinksTroca {
        var t = LinksTroca(rodar: { [unowned self] in self.rodar($0, $1, $2) }, versoes: { p in Self.instalados(p).map { $0.versao } })
        t.aberto = { [unowned self] p in self.doTulio(p) }
        t.sincronizando = { p in
            let v = try? URL(fileURLWithPath: p).resourceValues(forKeys: [.ubiquitousItemIsUploadingKey, .ubiquitousItemIsDownloadingKey])
            return v?.ubiquitousItemIsUploading == true || v?.ubiquitousItemIsDownloading == true
        }
        return t
    }

    static func instalados(_ p: LinksTroca.Programa) -> [(url: URL, versao: Int)] {
        (ids[p] ?? []).flatMap { NSWorkspace.shared.urlsForApplications(withBundleIdentifier: $0) }.compactMap { u in
            guard !u.path.contains("/.Trash"), let v = Bundle(url: u)?.infoDictionary?["CFBundleShortVersionString"] as? String, let n = Int(v.prefix { $0.isNumber }) else { return nil }
            return (u, n)
        }
    }

    private func abertos(_ p: LinksTroca.Programa) -> [NSRunningApplication] {
        (Self.ids[p] ?? []).flatMap { NSRunningApplication.runningApplications(withBundleIdentifier: $0) }.filter { !$0.isTerminated }
    }
    private func doTulio(_ p: LinksTroca.Programa) -> Bool { abertos(p).contains { $0.processIdentifier != meus[p]?.processIdentifier } }

    private func abrir(_ p: LinksTroca.Programa, _ arquivo: String) -> String? {
        let l = Self.instalados(p), v = p == .photoshop ? l.map { $0.versao }.max() : LinksTroca.versao(arquivo, p)
        guard let app = l.first(where: { $0.versao == v }) else { return nil }
        if let m = meus[p], !m.isTerminated {
            if m.bundleURL?.path == app.url.path { return app.url.path }
            fechar(p)
        }
        let c = NSWorkspace.OpenConfiguration(); c.activates = false; c.hides = true; c.addsToRecentItems = false
        let espera = DispatchSemaphore(value: 0)
        NSWorkspace.shared.openApplication(at: app.url, configuration: c) { [weak self] a, _ in self?.meus[p] = a; espera.signal() }
        guard espera.wait(timeout: .now() + 120) == .success, let a = meus[p] else { return nil }
        let ate = Date().addingTimeInterval(180)
        while !a.isFinishedLaunching, !a.isTerminated, Date() < ate { Thread.sleep(forTimeInterval: 1) }
        return a.isTerminated ? nil : app.url.path
    }

    private func rodar(_ p: LinksTroca.Programa, _ script: String, _ arquivo: String) -> LinksTroca.Resposta {
        guard let app = abrir(p, arquivo) else { return .falhou("não abriu") }
        let r = executar(p, app, script, limite)
        if case .semResposta = r { fechar(p, forcar: true) }
        return r
    }

    private func executar(_ p: LinksTroca.Programa, _ app: String, _ script: String, _ limite: TimeInterval) -> LinksTroca.Resposta {
        let jsx = NSTemporaryDirectory() + "tempo-links-" + UUID().uuidString + ".jsx"
        // o After não devolve o resultado do script para quem chamou: ele grava num arquivo
        let resposta = jsx + ".txt"
        let script = p != .after ? script : "var tempoR = " + script + "try { var tempoF = new File('\(resposta)'); tempoF.encoding = 'UTF-8'; if (tempoF.open('w')) { tempoF.write(tempoR); tempoF.close(); } } catch (e) {}\ntempoR;\n"
        defer { try? FileManager.default.removeItem(atPath: resposta) }
        guard (try? script.write(toFile: jsx, atomically: true, encoding: .utf8)) != nil else { return .falhou("sem espaço") }
        defer { try? FileManager.default.removeItem(atPath: jsx) }
        let verbo = p == .after ? "DoScript" : "do javascript"
        let as_ = "with timeout of \(Int(limite)) seconds\ntell application \"\(app)\" to \(verbo) \"$.evalFile(new File('\(jsx)'))\"\nend timeout"
        let o = Process(), saida = Pipe(), erro = Pipe()
        o.executableURL = URL(fileURLWithPath: "/usr/bin/osascript"); o.arguments = ["-e", as_]
        o.standardOutput = saida; o.standardError = erro
        let fim = DispatchSemaphore(value: 0); o.terminationHandler = { _ in fim.signal() }
        guard (try? o.run()) != nil else { return .falhou("osascript") }
        guard fim.wait(timeout: .now() + limite + 10) == .success else { o.terminate(); return .semResposta }
        let t = String(decoding: saida.fileHandleForReading.readDataToEndOfFile(), as: UTF8.self).trimmingCharacters(in: .whitespacesAndNewlines)
        let e = String(decoding: erro.fileHandleForReading.readDataToEndOfFile(), as: UTF8.self)
        if o.terminationStatus == 0 {
            if p == .after { return (try? String(contentsOfFile: resposta, encoding: .utf8)).map { .texto($0.trimmingCharacters(in: .whitespacesAndNewlines)) } ?? (t.isEmpty ? .semEscrita : .texto(t)) }
            return .texto(t)
        }
        return e.contains("-1743") ? .semPermissao : e.contains("-1712") ? .semResposta : .falhou(String(e.suffix(300)).trimmingCharacters(in: .whitespacesAndNewlines))
    }

    /// Fecha só o que abrimos, e só se ninguém abriu nada nele no meio tempo.
    private func fechar(_ p: LinksTroca.Programa, forcar: Bool = false) {
        guard let a = meus[p] else { return }
        meus[p] = nil
        guard !a.isTerminated else { return }
        if forcar { if !a.isActive { a.forceTerminate() }; return }   // na frente = o Tulio está olhando a janela
        if let u = a.bundleURL?.path, case .texto(let t) = executar(p, u, LinksTroca.script(p, "livre", [:]), 60), t == "ok|0|0" {
            a.terminate()
            let ate = Date().addingTimeInterval(60)
            while !a.isTerminated, Date() < ate { Thread.sleep(forTimeInterval: 0.5) }
        }
    }
    func fecharTudo() {
        for p in Array(meus.keys) { fechar(p) }
        if let a = acordado { ProcessInfo.processInfo.endActivity(a); acordado = nil }
    }

    // MARK: - Teste numa cópia

    /// Copia o arquivo e os links dele para uma pasta de teste e faz a troca lá. O arquivo escolhido só é lido.
    static func testar(_ path: String) -> [String: Any] {
        let fm = FileManager.default, nome = (path as NSString).lastPathComponent
        let base = fm.homeDirectoryForCurrentUser.path + "/Library/Application Support/Tempo/Teste de links"
        guard LinksTroca.Programa.de(path) != nil else { return ["erro": "Escolha um arquivo do Photoshop, Illustrator ou After."] }
        guard LinksDoJob.estado(path) == .ok else { return ["erro": "Esse arquivo ainda não foi baixado neste Mac."] }
        let raiz = base + "/" + JobPastas.nomeDePasta((nome as NSString).deletingPathExtension), frente = "1. Teste"
        do {
            try? fm.removeItem(atPath: base)   // só a pasta do teste anterior
            try fm.createDirectory(atPath: raiz + "/" + frente + "/_links", withIntermediateDirectories: true)
            try fm.copyItem(atPath: path, toPath: raiz + "/" + frente + "/" + nome)
        } catch { return ["erro": "Não consegui montar a pasta de teste: \(error.localizedDescription)"] }
        var copia = LinksCopia(raiz: raiz, frentes: [frente])
        _ = copia.sincronizar()
        let mac = LinksTrocaMac(); defer { mac.fecharTudo() }
        var t = mac.troca(); t.descanso = 0
        var linhas: [[String: Any]] = []
        for x in LinksTroca.plano(raiz: raiz, frentes: [frente], itens: copia.itens) {
            let f = t.trocar(x)
            if case .trocado = f { LinksTroca.anotar(&copia.itens, raiz: raiz, frentes: [frente], tarefa: x) }
            linhas.append(dados(x, f))
        }
        return ["nome": nome, "pasta": raiz, "linhas": linhas, "copiados": copia.itens.filter { $0.estado == .copiado }.count,
                "sem": copia.itens.filter { $0.estado != .copiado }.map { ["nome": ($0.origem as NSString).lastPathComponent, "estado": $0.estado.rawValue] }]
    }

    // MARK: - Troca automática

    /// O que não deu certo, para não insistir nem avisar de novo enquanto o arquivo for o mesmo (tenta outra vez em 7 dias).
    private struct Tentativa: Codable { var marca: String; var em: Double }

    /// Uma rodada: { jobs: [{ pid, path, ino, vol }], parado: minutos } → { agora: false } se ainda não é hora, ou o que foi feito.
    /// Um arquivo por vez. Mexeu no mouse ou no teclado: termina o do momento e para.
    static func rodada(_ d: [String: Any]) -> [String: Any] {
        func ocioso() -> TimeInterval { CGEventSource.secondsSinceLastEventType(.combinedSessionState, eventType: CGEventType(rawValue: ~0)!) }
        let minimo = ((d["parado"] as? NSNumber)?.doubleValue ?? 20) * 60, comeco = Date()
        guard ocioso() >= minimo, !ActivityMonitor.microfoneEmUso() else { return ["agora": false] }
        func livre() -> Bool { ocioso() >= Date().timeIntervalSince(comeco) }

        let guarda = "linksTentativas"
        var falhas = UserDefaults.standard.data(forKey: guarda).flatMap { try? JSONDecoder().decode([String: Tentativa].self, from: $0) } ?? [:]
        let mac = LinksTrocaMac()
        defer {
            mac.fecharTudo()
            // o que foi baixado e ajustado volta a ficar só na nuvem assim que subir; enquanto sobe, a nuvem recusa
            for min in [5.0, 30, 120] { DispatchQueue.global(qos: .utility).asyncAfter(deadline: .now() + min * 60) { DownloadsLimpeza.soltarDaNuvem() } }
        }
        let troca = mac.troca()
        var linhas: [[String: Any]] = [], parou = false, espera: [[String: Any]] = [], fora: [String] = []
        jobs: for x in (d["jobs"] as? [[String: Any]]) ?? [] {
            guard let pid = x["pid"] as? String, let p = x["path"] as? String else { continue }
            guard case .ok(let a) = JobPastas.seguir(path: p, ino: (x["ino"] as? String) ?? "", vol: (x["vol"] as? String) ?? "") else { fora.append(pid); continue }
            let raiz = a.path, frentes = LinksRegistro.frentes(raiz)
            guard !frentes.isEmpty else { continue }
            let mudou = LinksTroca.mudouDeLugar(raiz: raiz, frentes: frentes, arquivos: LinksTroca.arquivos(raiz: raiz, frentes: frentes))
            // registro de quando a pasta estava em outro lugar: a cópia do dia atualiza primeiro
            let job = LinksRegistro.ler().jobs[pid], itens = job?.raiz == raiz ? job?.itens ?? [] : []
            for t in mudou + LinksTroca.plano(raiz: raiz, frentes: frentes, itens: itens) {
                guard livre() else { parou = true; break jobs }
                if let f = falhas[t.arquivo], f.marca == LinksCopia.marcaDe(t.arquivo), Date().timeIntervalSince1970 - f.em < 7 * 86400 { continue }
                for c in [t.arquivo] + t.trocas.map({ $0.copia }) where LinksDoJob.estado(c) == .nuvem && !(c == t.arquivo && Nuvem.remota(c)) { if !Nuvem.trazer(c) { break } }
                guard livre() else { parou = true; break jobs }
                // dentro do registro: a cópia do dia não mexe na _links enquanto um arquivo dela está sendo trocado
                let f: LinksTroca.Fim = LinksRegistro.mudar(pid) { j in
                    let f = troca.trocar(t)
                    if case .trocado = f, j.raiz == raiz { LinksTroca.anotar(&j.itens, raiz: raiz, frentes: frentes, tarefa: t) }
                    return f
                } ?? .erro("Não consegui gravar o registro dos links.")
                switch f {
                case .esperar: espera.append(dados(t, f).merging(["pid": pid]) { a, _ in a })
                case .trocado(0): falhas[t.arquivo] = nil
                case .trocado: falhas[t.arquivo] = nil; Nuvem.pronto(t.arquivo); linhas.append(dados(t, f).merging(["pid": pid]) { a, _ in a })
                case .pulou, .erro:
                    falhas[t.arquivo] = Tentativa(marca: LinksCopia.marcaDe(t.arquivo), em: Date().timeIntervalSince1970)
                    linhas.append(dados(t, f).merging(["pid": pid]) { a, _ in a })
                }
                UserDefaults.standard.set(try? JSONEncoder().encode(falhas), forKey: guarda)
            }
        }
        return ["agora": true, "parou": parou, "linhas": linhas, "esperando": espera.count, "espera": espera, "fora": fora]
    }

    static func dados(_ x: LinksTroca.Tarefa, _ f: LinksTroca.Fim) -> [String: Any] {
        var d: [String: Any] = ["path": x.arquivo, "nome": (x.arquivo as NSString).lastPathComponent]
        switch f {
        case .trocado(let n): d["fim"] = "trocado"; d["n"] = n
        case .esperar(let m): d["fim"] = "esperar"; d["motivo"] = m
        case .pulou(let m): d["fim"] = "pulou"; d["motivo"] = m
        case .erro(let m): d["fim"] = "erro"; d["motivo"] = m
        }
        return d
    }
}
