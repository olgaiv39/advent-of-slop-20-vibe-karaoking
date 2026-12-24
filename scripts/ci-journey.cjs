module.exports = async ({page,assert})=>{
  assert.ok(await page.getByRole('heading',{level:1}).first().isVisible());
  await page.evaluate(()=>{
    navigator.mediaDevices.getUserMedia=async()=>{throw new DOMException('Denied by fixture','NotAllowedError');};
  });
  const button=page.locator('#mic');
  await button.click();
  await page.getByText(/Microphone permission was denied/).waitFor();
  assert.match(await button.textContent(),/Enable mic/);
  assert.ok(await page.locator('#record').isDisabled());
  await page.locator('advent-badge').getByRole('button',{name:'Share'}).click();
  assert.ok(await page.locator('advent-badge').getByRole('link',{name:/LinkedIn/}).isVisible());
};
