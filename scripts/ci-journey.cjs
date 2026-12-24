module.exports = async ({page,assert})=>{
  assert.ok(await page.getByRole('heading',{level:1}).first().isVisible());
  await page.locator('#open-setlist').click();
  await page.getByRole('heading',{name:'Tonight’s setlist'}).waitFor();
  assert.equal(await page.locator('.song-choice').count(),3);
  await page.keyboard.press('Escape');
  await page.getByRole('heading',{name:'Tonight’s setlist'}).waitFor({state:'hidden'});
  await page.locator('advent-badge').getByRole('button',{name:'Share'}).click();
  assert.ok(await page.locator('advent-badge').getByRole('link',{name:/LinkedIn/}).isVisible());
};
