const fs = require('fs');

// Lê o arquivo
const content = fs.readFileSync('src/inserir/modulo.txt', 'utf8');

// Verifica onde está a função neutronTemas e neutronEscurecer
const funcaoInicio = content.indexOf('function neutronTemas(dados) {');
const funcaoFim = content.indexOf('function neutronEscurecer(v) {');

if (funcaoInicio !== -1 && funcaoFim !== -1) {
    const funcao = content.substring(funcaoInicio, funcaoFim);
    
    // Conta chaves e parênteses
    let abertos = 0, fechados = 0;
    for (let i = 0; i < funcao.length; i++) {
        if (funcao[i] === '{') abertos++;
        else if (funcao[i] === '}') fechados++;
    }
    
    console.log('Função neutronTemas:');
    console.log('  Chaves:', 'abertos=' + abertos + ', fechados=' + fechados);
    
    // Adiciona a chave faltando
    const novoConteudo = content.substring(0, funcaoInicio) + 
                          '{' + 
                          content.substring(funcaoFim);
    
    console.log('\\nAdicionando chave faltante antes de function neutronEscurecer');
    fs.writeFileSync('src/inserir/modulo.txt', novoConteudo);
    console.log('Arquivo corrigido!');
} else {
    console.log('Erro: Não achou as funções');
}